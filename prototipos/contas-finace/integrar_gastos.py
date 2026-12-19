"""Integra o painel de gastos ao mesmo documento da carteira."""
from pathlib import Path
import re

here = Path(__file__).resolve().parent / 'gastos'


def integrar(page):
    def sub(old, new):
        nonlocal page
        assert old in page, old[:60]
        page = page.replace(old,new,1)
    def between(a,b,replacement):
        start = page.index(a)
        sub(page[start:page.index(b,start)],replacement)

    sub('</style>', (here/'gastos.css').read_text()+(here/'movimento.css').read_text()+'\n</style>')
    sub('<div class="balance">', '<div id="gTop" class="gs"></div><div class="balance">')
    sub('  <section class="view on" id="v-wallet">', '')
    sub('    <div class="sec" id="secDiario">', '''  <section class="view gs" aria-label="Gastos" id="v-gastos"></section>
  <section class="view on" id="v-wallet">
    <div class="sec" id="secDiario">''')
    sub('<nav aria-label="Navegação principal">', '<dialog id="gModal" class="gs" aria-labelledby="gTitle"></dialog><nav aria-label="Navegação principal">')
    sub('    <button class="tab" data-v="hist"', '''    <button class="tab" data-v="gastos" aria-label="Gastos" aria-controls="v-gastos">
      <svg viewBox="0 0 24 24"><rect x="2" y="4.5" width="20" height="15" rx="3"/><path d="M2 9.5h20M6 15h4"/></svg>
      <span class="tab-label">Gastos</span>
    </button>
    <button class="tab" data-v="hist"''')
    sub("const ORDEM = ['wallet','hist','fut'];","const ORDEM = ['wallet','gastos','hist','fut'];")
    sub("  const volta = ORDEM", "  movimento.cabecalho(t.dataset.v==='gastos');\n  const volta = ORDEM")
    sub("  document.body.classList.toggle('hide', oculto);", "  document.body.classList.toggle('hide', oculto); gastos.atualizar();")
    sub("$('btnNew').onclick = () => abrirSheet();","$('btnNew').onclick = () => document.body.classList.contains('em-gastos') ? gastos.novo() : abrirSheet();")
    # Calcular cada dia só uma vez por aplicação e cenário na sequência crescente de meses.
    # Reutilizar a função original na projeção mantendo as contas da carteira intactas.
    inicio = page.index("function crescido(")
    fim = page.index("/* Um resgate",inicio)
    projecao = page[inicio:fim].replace("function crescido(p, ds, incluirDia = ANTECIPA){",
                                       "function projetarSaldo(p, ds, incluirDia, cursor){")
    projecao = projecao.replace("let v = p.valor;", "let v = cursor.valor ?? p.valor;")
    projecao = projecao.replace("let d = D(p.data);", "let d = cursor.proximo ?? D(p.data);")
    projecao = projecao.replace("  cacheB.set(k,v);", "  cursor.valor=v;cursor.proximo=addD(fim,1);\n  cacheB.set(k,v);")
    sub('function pontosFut(shift){',projecao+'function pontosFut(shift){')
    sub('function pontosFut(shift){','function pontosFut(shift){\n  const cursores=carteira.map(()=>({}));')
    sub('    carteira.forEach(p => {\n      const b = brutoEm(p, ds), r = liquidar(p, b, ds);',
        '''    carteira.forEach((p,i) => {
      const b = projetarSaldo(p,ds,ANTECIPA,cursores[i])*mantido(p,ds), r = liquidar(p, b, ds);''')
    sub('  graficoHist(dados);\n  graficoFut(dados);',"""  if($('v-hist').classList.contains('on'))graficoHist(dados);
  if($('v-fut').classList.contains('on'))graficoFut(dados);""")
    between('function moveMind(grupo){','/* ao rolar,','function moveMind(grupo){movimento.seletor($(grupo))}\n\n')
    between('  const coluna = Array.from(t.parentElement', "  document.querySelectorAll('.view')",'')
    between('  requestAnimationFrame(() => {\n    const d = calcular();\n    if(t.dataset.v', "});\n$('btnEye').onclick", """  movimento.vista(t);
  if(t.dataset.v==='hist'||t.dataset.v==='fut')requestAnimationFrame(()=>{
    if(!t.classList.contains('on'))return;
    if(t.dataset.v==='hist')graficoHist(calcular());else graficoFut(calcular());
  });
""")
    sub("async function sincronizar(silencioso){","async function sincronizar(silencioso){\n  if(!silencioso&&typeof movimento!=='undefined')movimento.atualizar();")
    sub("if(e.target.closest('.sheet'))","if(e.target.closest('.sheet,dialog'))")
    sub("  setTimeout(() => $('fValor').focus({preventScroll:true}), 350);",
        "  setTimeout(() => {if($('sheet').classList.contains('on'))$('fValor').focus({preventScroll:true})}, reduz()?0:340);")
    page=re.sub(r'<div class="(chip(?: on)?)" (data-[mr]="\d+")>([^<]+)</div>',r'<button type="button" class="\1" \2>\3</button>',page)
    # As linhas ficam completas mesmo quando o sistema desabilita animações.
    page, linhas = re.subn(r'stroke-dasharray="2000" stroke-dashoffset="2000">\s*<animate attributeName="stroke-dashoffset"[^>]+/>',
                           'class="serie-animada" pathLength="1">',page)
    assert linhas==3
    between('opacity="0">\n        <animate attributeName="opacity"', '</rect>','class="barra-dia" style="--espera:${i*2}ms" opacity=".9">')
    between("addEventListener('orientationchange', () => setTimeout(()=>{ graficoHist", "/* Estado v2:", """
addEventListener('resize',()=>{
  movimento.posicionar();
  clearTimeout(window._rz);
  window._rz=setTimeout(()=>{
    if($('v-hist').classList.contains('on'))graficoHist(calcular());
    if($('v-fut').classList.contains('on'))graficoFut(calcular());
  },150);
});
function configurarSeletor(id,escolher){
  const grupo=$(id);
  grupo.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('on'))));
  grupo.onclick=e=>{
    const b=e.target.closest('button');
    if(!b||b.classList.contains('on'))return;
    const de=movimento.posicao(grupo);
    for(const op of grupo.querySelectorAll('button')){
      op.classList.toggle('on',op===b);
      op.setAttribute('aria-pressed',String(op===b));
    }
    movimento.seletor(grupo,de);
    escolher(b.dataset);
    const hist=id.endsWith('Hist');
    if(hist)graficoHist(calcular());else graficoFut(calcular());
    movimento.entrar($(hist?'svgHist':'svgFut'));
  };
}
configurarSeletor('segHist',d=>janela=+d.r);
configurarSeletor('modeHist',d=>modoHist=d.m);
configurarSeletor('segFut',d=>meses=+d.m);
configurarSeletor('modeFut',d=>modoFut=d.m);

""")
    sub("  addEventListener('resize', () => { moveMind('modeHist'); moveMind('modeFut'); });","")

    # O mesmo estado participa da cópia local, do backup e da gravação por revisão.
    def juntar(*nomes):
        return '\n'.join((here / f'{nome}.js').read_text() for nome in nomes) + '\n'

    sub('/* Estado v2:', juntar('calculos','estado') + '/* Estado v2:')
    sub('(async () => {\n  await carregar();', juntar('gastos','movimento') +
        'renderGastos=gastos.atualizar;\n(async () => {\n  await carregar();')
    sub('function render(){','function render(){\n  renderGastos();')
    sub('return {v:2,carteira,diario:DIARIO,sync:SYNC', 'return {v:2,carteira,gastos:GASTOS,diario:DIARIO,sync:SYNC')
    sub('DIARIO=validarDiario(s.diario);','DIARIO=validarDiario(s.diario);\n    GASTOS=validarGastos(s.gastos);')
    sub('    const seguir=await confirmarImportacao(lista.length,Object.keys(diario).length,carteira.length);',
        '''    const novosGastos=validarGastos(s.gastos);
    const seguir=await confirmarImportacao(lista.length,Object.keys(diario).length,carteira.length,s.gastos!==undefined);''')
    sub('    carteira=lista;DIARIO=diario;', '    if(s.gastos!==undefined)receberGastos(novosGastos);\n    carteira=lista;DIARIO=diario;')
    sub('function confirmarImportacao(aplicacoes,dias,atuais){','function confirmarImportacao(aplicacoes,dias,atuais,comGastos){')
    sub('  modal.showModal();return new Promise(resolve=>modal.addEventListener', """  $('protoImportAviso').textContent+=comGastos?' Os gastos também serão substituídos pelos do backup.':' Este arquivo não inclui gastos. Os gastos atuais serão mantidos.';
  modal.returnValue='';
  modal.showModal();return new Promise(resolve=>modal.addEventListener""")
    sub('diario:validarDiario(prefs.diario),prefs};', 'diario:validarDiario(prefs.diario),gastos:validarGastos(prefs.gastos),prefs};')
    sub('carteira:validarCarteira(lista),diario:{},prefs};','carteira:validarCarteira(lista),diario:{},gastos:FinaceGastos.vazio(),prefs};')
    sub('atual.revision!==SYNC.revision && conteudoCarteira(atual.carteira)!==conteudoCarteira(carteira)',
        'atual.revision!==SYNC.revision && (conteudoCarteira(atual.carteira)!==conteudoCarteira(carteira) || !mesmosGastos(atual.gastos,GASTOS))')
    sub('carteira:snapshot,diario:DIARIO,','carteira:snapshot,diario:DIARIO,gastos:GASTOS,')
    sub('      carteira=remoto.carteira;', '      carteira=remoto.carteira;\n      receberGastos(remoto.gastos);')
    sub('carteira:remoto.carteira,diario:remoto.diario}', 'carteira:remoto.carteira,diario:remoto.diario,gastos:remoto.gastos}')
    sub('  carteira=CONFLITO.carteira;', '  receberGastos(CONFLITO.gastos);\n  carteira=CONFLITO.carteira;')
    sub('Escolha qual carteira usar para continuar sincronizando.', 'A escolha vale para investimentos e gastos. Selecione a versão que deseja manter.')
    sub('function statusTaxas(){', """function statusTaxas(){
  const estadoGastos=$('gSync');
  if(estadoGastos)estadoGastos.textContent=NUVEM_OK?'Salvo na nuvem':NUVEM_MSG;""")
    page=page.replace('Limpar carteira','Limpar apenas investimentos').replace("toast('Carteira apagada')","toast('Investimentos apagados')")
    return page

/* Controles do Finace. Nenhum temporizador bloqueia a próxima escolha. */
const movimento=(()=>{
  const preferencia=matchMedia('(prefers-reduced-motion: reduce)');
  const curva='cubic-bezier(.22,.82,.28,1)';
  const emCurso=new Map();
  function parar(el){
    emCurso.get(el)?.cancel();
    emCurso.delete(el);
  }
  function respeitarPreferencia(){
    if(preferencia.matches)for(const el of emCurso.keys())parar(el);
    return preferencia.matches;
  }
  function animar(el,quadros,ms,opcoes={}){
    if(!el?.animate||respeitarPreferencia())return;
    parar(el);
    const a=el.animate(quadros,{duration:ms,easing:curva,...opcoes});
    emCurso.set(el,a);
    a.onfinish=a.oncancel=()=>{if(emCurso.get(el)===a)emCurso.delete(el)};
    return a;
  }
  preferencia.addEventListener('change',respeitarPreferencia);
  // Resposta curta para toques rápidos, inclusive quando a aba redesenha seus controles.
  document.addEventListener('click',e=>{
    const alvo=e.target.closest('.gs button,.modes button,.chips button');
    if(!alvo)return;
    const icone=alvo.querySelector('.marca-banco,.g-ico,svg');
    if(icone)animar(icone,[{scale:'.9'},{scale:'1.09',offset:.46},{scale:'1'}],260);
  },true);
  const nav=document.querySelector('nav'),ind=$('navInd'),hero=document.querySelector('.hero');
  const botoes=[...nav.querySelectorAll('.tab')];
  let anterior,novoAberto=false;
  function menu(){
    const acao=$('sheetDados').classList.contains('on')?$('tabDados'):
      ($('sheet').classList.contains('on')||novoAberto&&$('gModal').open)?$('btnNew'):null;
    const alvo=acao||nav.querySelector('.tab.on');
    if(!alvo)return;
    nav.classList.toggle('tem-painel',!!acao);
    for(const b of botoes){
      b.classList.toggle('destino',b===acao);
      if(!b.dataset.v)b.setAttribute('aria-expanded',String(b===acao));
    }
    if(anterior===alvo)return;
    const pos=botoes.indexOf(alvo);
    const salto=Math.abs(pos-botoes.indexOf(anterior));
    // Deixar a seleção aparecer antes que o painel cubra a barra e retornar quando ela reaparecer.
    const volta=anterior&&!anterior.dataset.v&&!acao;
    ind.style.setProperty('--volta-nav',volta?'145ms':'0ms');
    ind.style.setProperty('--tempo-nav',!anterior?'0ms':acao?'185ms':volta?'245ms':Math.min(375,285+salto*19)+'ms');
    ind.style.transform=`translateX(${pos*100}%)`;
    if(anterior){
      // O invólucro cuida da translação, enquanto a escala cede no meio do percurso.
      const largura=1.07+Math.min(4,salto)*.022;
      animar(ind,[{scale:'1 1'},{scale:largura+' .945',offset:.31},{scale:'.986 1.014',offset:.78},{scale:'1 1'}],acao?180:volta?240:335,{easing:'ease-in-out',delay:volta?145:0});
      animar(alvo.querySelector('svg'),[{transform:'scale(.94)'},{transform:'translateY(-1px) scale(1.075)',offset:.46},{transform:'none'}],285,{easing:'ease-out',delay:volta?145:0});
    }
    anterior=alvo;
  }
  const paineis=new MutationObserver(()=>{
    if(!$('gModal').open)novoAberto=false;
    menu();
  });
  for(const id of ['sheetDados','sheet','gModal'])paineis.observe($(id),{attributes:true,attributeFilter:[id==='gModal'?'open':'class']});
  $('btnNew').addEventListener('click',()=>{novoAberto=$('gModal').open;menu()});
  function cabecalho(paraGastos){
    const mudou=document.body.classList.contains('em-gastos')!==paraGastos;
    if(!mudou)return;
    const suave=anterior&&!preferencia.matches;
    const altura=suave?hero.getBoundingClientRect().height:0;
    parar(hero);
    gastos.ativar(paraGastos);
    if(!suave)return;
    const destino=hero.getBoundingClientRect().height;
    document.body.classList.add('em-troca');
    const a=animar(hero,[{height:altura+'px'},{height:destino+'px'}],290);
    const pronto=()=>{if(!emCurso.has(hero)||emCurso.get(hero)===a)document.body.classList.remove('em-troca')};
    if(a)a.finished.then(pronto,pronto);else pronto();
    for(const el of hero.children){
      if(!el.matches('.topbar')&&el.offsetHeight)entrar(el,0,6);
    }
    entrar(hero.querySelector('h1'),0,3);
  }
  function entrar(el,x=0,y=4){
    animar(el,[{opacity:.55,transform:`translate(${x}px,${y}px)`},{opacity:1,transform:'none'}],220);
  }
  // Captura a posição visual atual, inclusive se o dedo mudar de direção no meio do percurso.
  function posicao(grupo){
    const ind=grupo?.querySelector('.mind');
    if(!ind?.offsetWidth)return null;
    const r=ind.getBoundingClientRect(),pai=grupo.getBoundingClientRect();
    return {x:r.left-pai.left+grupo.scrollLeft,w:r.width};
  }
  function seletor(grupo,de){
    if(!grupo?.offsetWidth)return;
    const botao=grupo.querySelector('.on,[aria-pressed=true],.sel');
    if(!botao)return;
    let indicador=grupo.querySelector('.mind');
    if(!indicador){
      indicador=document.createElement('span');
      indicador.className='mind';indicador.setAttribute('aria-hidden','true');grupo.prepend(indicador);
    }
    if(grupo.matches('.chips'))for(const c of grupo.querySelectorAll('.chip')){
      c.style.setProperty('--inicio',c.offsetLeft+'px');
      c.style.setProperty('--largura',c.offsetWidth+'px');
    }
    const x=botao.offsetLeft,w=botao.offsetWidth;
    grupo.classList.add('com-indicador');
    parar(indicador);
    Object.assign(indicador.style,{width:w+'px',height:botao.offsetHeight+'px',top:botao.offsetTop+'px',transform:`translateX(${x}px)`});
    if(!de||!w||Math.abs(de.x-x)<1&&Math.abs(de.w-w)<1)return;
    animar(indicador,[
      {transform:`translateX(${de.x}px) scaleX(${de.w/w})`},
      {transform:`translateX(${x}px) scaleX(1)`}
    ],295,{easing:'cubic-bezier(.24,.82,.3,1.025)'});
  }
  function posicionar(){
    const atual=document.querySelector('.view.on');
    atual?.querySelectorAll('.modes,.chips:not(#chips),.g-seg,.g-spans').forEach(el=>seletor(el));
  }
  function vista(t){
    menu();posicionar();
    if(t.dataset.v==='gastos'&&document.querySelector('.g-barras'))barras();
  }
  function antesGastos(){
    return {aba:posicao(document.querySelector('.g-seg')),periodo:posicao(document.querySelector('.g-spans'))};
  }
  function depoisGastos(antes){
    seletor(document.querySelector('.g-seg'),antes.aba);
    seletor(document.querySelector('.g-spans'),antes.periodo);
  }
  function barras(){
    document.querySelectorAll('.g-barras button span').forEach((barra,i)=>{
      barra.style.transformOrigin='bottom';
      animar(barra,[{transform:'scaleY(.84)',opacity:.6},{transform:'none',opacity:1}],260,{delay:i*10,fill:'backwards'});
    });
  }
  function conteudo(aba){
    const corpo=document.querySelector('.g-conteudo');
    if(aba)entrar(corpo,6,0);
    if(corpo?.querySelector('.g-barras'))barras();
  }
  function mes(direcao){
    entrar(document.querySelector('#gTop .g-periodo button:nth-child(2)'),direcao*9,0);
    entrar(document.querySelector('#gTop .g-painel'),direcao*6,0);
    conteudo(true);
  }
  function atualizar(){
    for(const svg of document.querySelectorAll('#btnSync svg,#mbSync svg')){
      const atual=getComputedStyle(svg).transform;
      const m=new DOMMatrix(atual==='none'?undefined:atual);
      const angulo=Math.atan2(m.b,m.a)*180/Math.PI;
      animar(svg,[{transform:`rotate(${angulo}deg)`},{transform:'rotate(360deg)'}],560,{easing:'cubic-bezier(.25,.08,.15,1)'});
    }
    entrar($('taxStatus'));
  }
  return {cabecalho,vista,atualizar,entrar,posicao,seletor,posicionar,antesGastos,depoisGastos,conteudo,mes};
})();

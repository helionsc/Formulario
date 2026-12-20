const gastos=(()=>{
  const M=FinaceGastos, atual=hoje().slice(0,7), raiz=$('v-gastos'), topo=$('gTop'), modal=$('gModal');
  let mes=atual, aba='resumo', filtroId='',periodo=6, ano=+mes.slice(0,4), aberto=false;
  const base=()=>GASTOS, ver=()=>M.resumo(base(),mes);
  const niveis=['Crítica','Em alerta','Regular','Saudável','Excelente'];
  const cores=['#bb3447','#b45209','#93670b','#087857','#255eb5'];
  const limites=['Gastos acima da renda','De 0% a menos de 10%','De 10% a menos de 20%','De 20% a menos de 35%','35% ou mais'];
  const mesesPt=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  const nomeMes=m=>mesesPt[Number(m.slice(5))-1], titulo=m=>nomeMes(m)+' de '+m.slice(0,4);
  const din=v=>v==null?'—':(v<0?'−':'')+fmt(Math.abs(v)/100);
  const num=v=>v.toLocaleString('pt-BR',{maximumFractionDigits:4});
  const perc=v=>v==null?'—':v.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
  const label=c=>nomesCurtos.get(c.banco)||c.banco;
  const icones={
    volta:'M15 5l-7 7 7 7',avanca:'M9 5l7 7-7 7',baixo:'M6 9l6 6 6-6',mais:'M12 5v14M5 12h14',
    editar:'M15 5l4 4M4 20l4-1L21 6l-3-3L5 16z',fechar:'M6 6l12 12M18 6L6 18',
    seta:'M5 6l14 12M9 18h10V8',alta:'M5 18L19 6M9 6h10v10',info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5M12 7.8v.2',
    pulso:'M2 12h5l3-7 4 14 3-7h5',repetir:'M4 10V8q0-3 3-3h13l-3-3M20 14v2q0 3-3 3H4l3 3',
    cartao:'M5 5h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M7 15h3',
    dinheiro:'M4 6h16v12H4zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    estrela:'M12 2l2.9 6.2L22 9.3l-5.1 5 1.2 7L12 18l-6.1 3.3 1.2-7-5.1-5 7.1-1.1z',
    recibo:'M5 21V3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2zM9 10h6M9 14h4'
  };
  const ico=(nome,tam=18)=>`<svg width="${tam}" height="${tam}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${icones[nome]}"/></svg>`;
  const btn=(acao,texto,classe='',rotulo='')=>`<button type="button" data-g="${acao}" class="${classe}" ${rotulo?'aria-label="'+esc(rotulo)+'"':''}>${texto}</button>`;
  const proximo=ico('avanca',15);
  const nota=t=>`<p class="g-nota">${t}</p>`;
  const detalhe=(t,v,extra='')=>`<div class="g-linha ${extra}"><span>${t}</span><b class="money">${v}</b></div>`;
  const cab=(t,a='',txt='Adicionar')=>`<div class="g-cab"><h2>${t}</h2>${a?btn(a,ico('mais',16)+txt,'g-link'):''}</div>`;
  const nivel=s=>s?.nivel==null?'Sem avaliação':niveis[s.nivel];
  const corNivel=s=>cores[s?.nivel]||'#606d80';
  const valorNivel=s=>s?.pct==null?nivel(s):nivel(s)+' · '+perc(s.pct);
  const dicaPontos=c=>!c.fatura?'Informar fatura':c.pontos==null?'Falta cotação':!c.fatura.taxa?'Sem pontos':'≈ '+num(c.pontos)+' pts';
  const totalPts=a=>a.pendentes===a.cartoes.length?'—':a.semCambio&&a.semCambio===a.cartoes.length-a.pendentes?'Falta cotação':'≈ '+num(a.pts)+' pts'+(a.semCambio?' parciais':'');
  const resumoCartao=(c,acao)=>btn(acao,`${marcaBanco(c.banco)}<span class="g-esq"><b>${esc(label(c))}</b><small>${esc(c.nome)} · ${num(c.fatura?.taxa??c.taxa)} pts/US$</small></span>
      <span class="g-dir"><b class="money">${din(c.valorFatura)}</b><small class="${c.fatura?'hideable':'g-pendente'}">${dicaPontos(c)}</small></span>${proximo}`,'g-item');
  function salvarAlteracao(texto){
    modal.close();
    atualizar();
    salvar().then(ok=>toast(ok?texto:'Falha ao salvar no aparelho. Verifique a sincronização em Dados.'));
  }
  function ativar(on){
    aberto=on;
    document.body.classList.toggle('em-gastos',on);
    document.querySelector('.topbar h1').textContent=on?'Gastos':'Investimentos';
    $('btnNew').querySelector('.tab-label').textContent=on?'Novo':'Aplicar';
    $('btnNew').setAttribute('aria-label',on?'Novo lançamento':'Nova aplicação');
    $('btnNew').setAttribute('aria-controls',on?'gModal':'sheet');
    if(on)atualizar();
  }
  function atualizar(){
    if(!aberto)return;
    if(filtroId && filtroId!=='total' && !base().cartoes.some(c=>c.id===filtroId))filtroId='';
    const antes=movimento.antesGastos();
    const a=ver(),ant=M.resumo(base(),M.deslocar(mes,-1)),s=a.saude;
    const dif=a.total-ant.total;
    const compara=a.informado&&!a.pendentes&&ant.informado&&!ant.pendentes&&ant.total>0;
    let variacao=compara?`<span class="hideable ${dif<0?'g-fav':dif>0?'g-alta':''}">${dif?ico(dif<0?'seta':'alta',14)+perc(Math.abs(dif)*100/ant.total)+(dif<0?' a menos':' a mais'):'Mesmo total'} que em ${nomeMes(ant.mes).toLowerCase()}</span>`:'Ver composição '+proximo;
    if(a.pendentes)variacao=`${a.pendentes} ${a.pendentes===1?'fatura pendente':'faturas pendentes'}${a.previsto?' · inclui fixos previstos':''} ${proximo}`;
    topo.innerHTML=`<div class="g-periodo">${btn('anterior',ico('volta'),'','Mês anterior')}${btn('calendario',titulo(mes)+ico('baixo',16))}${btn('proximo',ico('avanca'),'','Próximo mês')}</div>
      <div class="g-painel">
       ${btn('total',`<span>${a.pendentes?'Gasto parcial':'Total gasto no mês'} ${ico('info',14)}</span><strong class="money" style="--t:${Math.max(5,fmtC(a.total/100).length)}"><em>R$</em> ${fmtC(a.total/100)}</strong><small>${variacao}</small>`,'g-grande')}
       <div class="g-par">
       ${btn('renda',`<span>Renda líquida ${ico('editar',13)}</span><b class="${s?'money':''}">${s?din(a.renda):'Informar renda'}</b>`)}
       ${btn('saude',`<span>${s?.saldo<0?'Déficit':a.pendentes?'Sobra parcial':'Disponível para investir'} ${proximo}</span><b class="money ${s?.saldo<0?'g-alta':'g-fav'}">${din(s?.saldo)}</b>`)}
       </div>
      </div>`;
    const nav=[['resumo','Resumo'],['fixos','Gastos fixos'],['historico','Histórico']].map(([k,n])=>`<button type="button" data-g="aba:${k}" aria-pressed="${aba===k}">${n}</button>`).join('');
    raiz.innerHTML=`<div class="g-seg">${nav}</div><div class="g-conteudo">${aba==='resumo'?resumo(a):aba==='fixos'?fixos(a):historico()}
      <p id="gSync" role="status"></p>
    </div>`;
    statusTaxas();
    movimento.depoisGastos(antes);
  }
  function ultimoMes(g){
    const ultimo=g.ultimo;
    const data=ultimo?nomeMes(ultimo.mes).slice(0,3).toLowerCase()+'/'+ultimo.mes.slice(2,4):'';
    return `<span class="g-ultimo"><span>Último mês${data?' · '+data:''}</span><b class="hideable">${ultimo?valorNivel(ultimo.saude):'Sem fechamento'}</b></span>`;
  }
  const duracao=g=>g.n?g.n+(g.n===1?' mês':' meses'):'';
  function resumo(a){
    const media=M.geral(base(),atual),s=media.saude;
    const health=`<div class="g-gauge" style="--cor:${corNivel(s)}"><svg aria-hidden="true" viewBox="0 0 52 52"><circle cx="26" cy="26" r="22" stroke="#e9edf4"/><circle cx="26" cy="26" r="22" stroke="currentColor" stroke-linecap="round" pathLength="100" stroke-dasharray="${s?.nivel!=null?(s.nivel+1)*20:0} 100" transform="rotate(-90 26 26)"/></svg>${ico('pulso',26)}</div>
      <span class="g-esq"><b>Saúde financeira</b><small>Média geral${media.n?' · '+duracao(media):''}</small></span>
      <span class="g-dir hideable" style="color:${corNivel(s)}"><strong>${perc(s?.pct)}</strong><small>${nivel(s)}</small></span>${proximo}`;
    return `${btn('saude','<span class="g-principal">'+health+'</span>'+ultimoMes(media),'g-bloco g-health')}
      ${cab('Cartões de crédito','cartao','Novo cartão')}
      <div class="g-bloco">${a.cartoes.length?a.cartoes.map(c=>resumoCartao(c,'fatura:'+c.id)).join('')+
      `<div class="g-total"><span>${a.pendentes?'Fechadas ('+(a.cartoes.length-a.pendentes)+'/'+a.cartoes.length+')':'Total das faturas'}</span><span class="hideable">${ico('estrela',13)} ${totalPts(a)}</span><b class="money">${din(a.faturado)}</b></div>`:
      `<div class="g-vazio">${ico('cartao',32)}<b>Nenhum cartão neste mês</b>${nota('Cadastre um cartão para registrar a fatura fechada e estimar seus pontos.')}${btn('cartao','Adicionar cartão','cta')}</div>`}</div>
      ${anteriores()}
      ${base().cartoes.filter(c=>base().meses[mes]?.pausados?.includes(c.id)).map(c=>
        btn('retomar:'+c.id,ico('repetir',16)+' Reativar '+esc(label(c))+' · '+esc(c.nome),'g-link g-centro')).join('')}
      ${cab('Fora dos cartões')}
      <div class="g-bloco">${linha('aba:fixos','repetir','Gastos fixos','Débito, Pix ou boleto',din(a.fora))}
      ${linha('renda','recibo','Outros gastos','Sem cartões ou fixos',din(a.outros))}</div>
      ${btn('total','Ver composição dos gastos '+proximo,'g-link g-centro')}`;
  }
  function anteriores(){
    const lista=base().cartoes.filter(c=>c.inicio>mes);
    return lista.length?btn('anteriores','Usar cartão já cadastrado '+proximo,'g-link g-centro'):'';
  }
  function ativarAnterior(id){
    const c=base().cartoes.find(x=>x.id===id);
    confirmar('Incluir '+esc(label(c))+' · '+esc(c.nome)+' a partir de '+titulo(mes).toLowerCase()+'? Os meses intermediários ficarão com a fatura pendente até o preenchimento.','Incluir cartão',()=>{
      c.inicio=mes;salvarAlteracao('Cartão incluído');fatura(id);
    });
  }
  function linha(acao,icone,t,sub,valor=''){
    return btn(acao,`<span class="g-ico">${ico(icone,20)}</span><span class="g-esq"><b>${t}</b><small>${sub}</small></span>${valor?'<b class="money">'+valor+'</b>':''}${proximo}`,'g-item');
  }
  function listaFixos(lista){
    return lista.map(f=>linha('fixo:'+f.id,'repetir',esc(f.nome),f.pausado?'Cartão pausado':f.fim===mes?'Só até este mês':'Mensal',din(f.valor))).join('');
  }
  function fixos(a){
    const nosCartoes=M.soma(a.cartoes,c=>c.fixo);
    return `${cab('Gastos fixos','fixo','Fixo')}
      <div class="g-bloco g-interno">${detalhe('Total de fixos',din(nosCartoes+a.fora),'g-forte')}
      ${detalhe('Nos cartões',din(nosCartoes))}${detalhe('Fora dos cartões',din(a.fora))}
      ${nota('Os fixos vinculados já fazem parte da fatura. Antes do fechamento, entram apenas na previsão.')}</div>
      ${a.cartoes.filter(c=>c.vinculados.length).map(c=>cab(esc(label(c))+' · '+esc(c.nome))+`<div class="g-bloco">${listaFixos(c.vinculados)}${btn('fatura:'+c.id,(c.fatura?'Ver fatura':'Informar fatura')+' '+proximo,'g-link g-centro')}</div>`).join('')}
      ${a.fora?cab('Fora dos cartões')+'<div class="g-bloco">'+listaFixos(a.fixos.filter(f=>!f.cartao))+'</div>':''}
      ${btn('fixo',ico('mais')+' Adicionar gasto fixo','cta g-dist')}`;
  }

  function historico(){
    const todos=filtroId==='total',unico=!!filtroId&&!todos;
    const serie=Array.from({length:periodo},(_,i)=>{
      const a=M.resumo(base(),M.deslocar(mes,1-periodo+i));
      const c=a.cartoes.find(c=>c.id===filtroId);
      const parcial=unico?!c?.fatura:!!a.pendentes;
      const v=unico?c?.fatura?.valor:todos?(a.informado?a.total:null):a.cartoes.length>a.pendentes?a.faturado:null;
      return {...a,v,parcial,c};
    });
    const max=Math.max(...serie.map(a=>a.v||0),1);
    const legenda=v=>v==null?'—':v>=1e7?(v/1e5).toLocaleString('pt-BR',{maximumFractionDigits:1})+'k':Math.round(v/100).toLocaleString('pt-BR');
    const pts=M.soma(serie,a=>unico?a.c?.pontos||0:a.pts);
    const incompleto=serie.some(a=>unico?a.c?.fatura&&a.c.pontos===null:a.semCambio);
    const completos=serie.filter(a=>!a.parcial&&a.v!=null);
    const media=completos.length?M.soma(completos,a=>a.v)/completos.length:null;
    return `<div class="g-cab"><h2>Evolução mensal</h2><div class="g-spans">${[3,6,12].map(n=>btn('periodo:'+n,n+'M',n===periodo?'sel':'')).join('')}</div></div>
    <div class="g-bloco g-interno">
      <div class="f"><select id="gFiltro" aria-label="Filtrar histórico">
        <option value="">Faturas de todos os cartões</option><option value="total" ${todos?'selected':''}>Todos os gastos</option>
        ${base().cartoes.map(c=>`<option value="${c.id}" ${c.id===filtroId?'selected':''}>${esc(label(c))} · ${esc(c.nome)}</option>`).join('')}
      </select></div>
      ${detalhe('Média mensal',din(media),'g-forte')}
      <div class="g-barras hideable">${serie.map(a=>btn('mes:'+a.mes,`<span style="height:${Math.max(2,(a.v||0)*100/max)}%">${periodo<=6?'<b>'+legenda(a.v)+'</b>':''}</span><small>${nomeMes(a.mes).slice(0,periodo>6?1:3)}</small>`,(a.v==null?'sem':a.parcial?'parcial':a.mes===mes?'atual':''),titulo(a.mes)+' · '+din(a.v))).join('')}</div>
      ${!todos?detalhe('Pontos estimados no período',pts||!incompleto?num(pts)+' pts'+(incompleto?' (parcial)':''):'Falta cotação'):''}
      ${nota(completos.length?'Média de '+completos.length+(completos.length===1?' mês':' meses')+' · Toque nas barras para ver detalhes.':'Aguardando o fechamento das faturas.')}
    </div>
    ${cab('Mês a mês')}
    <div class="g-bloco">${serie.reverse().map(a=>btn('mes:'+a.mes,`<span class="g-esq"><b>${titulo(a.mes)}</b><small class="hideable" style="color:${corNivel(a.completo?a.saude:null)}">${a.completo?valorNivel(a.saude):a.pendentes?'Saúde parcial':'Sem avaliação'}</small></span>
      <span class="g-dir"><b class="money">${din(a.v)}</b><small class="hideable">${a.v==null?'Sem registro':a.parcial?'Parcial':unico?dicaPontos(a.c):todos?'Gasto total':totalPts(a)}</small></span>${proximo}`,'g-item')).join('')}</div>
    ${nota('O nível de saúde considera todos os gastos do mês, mesmo ao filtrar um cartão.')}`;
  }
  function painel(t,conteudo,confirmar,acao){
    modal.oncancel=null;
    modal.innerHTML=`<div class="g-titulo"><h2 id="gTitle">${t}</h2>${btn('fechar',ico('fechar',21),'','Fechar')}</div>
      <form autocomplete="off">${conteudo}<div role="alert" class="g-erro" id="gErro"></div>${acao?`<button class="cta" type="submit">${confirmar}</button>`:''}</form>`;
    modal.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      try{acao?.()}catch(e){$('gErro').textContent=e.message;$('gErro').scrollIntoView({block:'nearest'})}
    };
    if(!modal.open)modal.showModal();
    else movimento.entrar(modal.querySelector('form'),0,5);
    modal.scrollTop=0;
  }
  function confirmar(texto,legenda,acao){
    painel(legenda,nota(texto)+btn('fechar','Cancelar','g-link g-centro'),legenda,acao);
  }
  const campo=(id,t,v='',hint='',decimal=true,extra='')=>`<div class="f"><label for="${id}">${t}</label><input id="${id}" value="${esc(v)}" placeholder="${esc(hint)}" ${decimal?'inputmode="decimal" maxlength="18"':'maxlength="45"'} ${extra}></div>`;
  const texto=id=>$(id).value.trim();
  function numero(id,casas=2,opcional=false){
    let v=texto(id).replace(/^R\$\s*/i,'');
    if(!v&&opcional)return null;
    if(v.includes(',')||casas===2&&/^\d{1,3}(\.\d{3})+$/.test(v)){
      if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(,\d+)?$/.test(v))throw Error('Use valores no formato 1.234,56.');
      v=v.replaceAll('.','').replace(',','.');
    }
    if(!/^\d+(\.\d+)?$/.test(v)||(v.split('.')[1]||'').length>casas||+v>999999999){
      throw Error('Confira o campo “'+$(id).labels[0].textContent+'”. Use um valor a partir de zero com até '+casas+' casas decimais.');
    }
    return +v;
  }
  const cent=(id,opcional=false)=>{const v=numero(id,2,opcional);return v===null?null:Math.round(v*100)};
  const entrada=n=>n==null?'':fmtC(n/100);
  const dadosMes=()=>M.registro(base(),mes);
  function renda(){
    const a=ver();
    const padrao=M.rendaSeguinte(base(),mes);
    const anterior=M.deslocar(mes,-1);
    painel('Renda e gastos avulsos',nota(titulo(mes))+
      campo('gRenda','Renda líquida (R$)',entrada(a.renda),'Ex. 5.000,00')+
      `<div class="f g-repeticao">
        <label for="gRepetir">${ico('repetir',16)} Repetir renda</label>
        <select id="gRepetir">
          <option value="mes">Só este mês</option>
          <option value="depois">Este mês e os próximos</option>
          ${mes>'2000-01'?'<option value="antes">Este mês e os anteriores</option><option value="ambos">Anteriores e próximos</option>':''}
          ${padrao!==null?'<option value="parar">Parar após este mês</option>':''}
        </select>
        <div id="gIntervalo" hidden>
          <label for="gDesde">Repetir desde</label>
          <input id="gDesde" type="month" min="2000-01" max="${anterior}" value="${anterior}" disabled>
        </div>
        <p id="gComoRepete" class="g-nota" aria-live="polite"></p>
      </div>`+
      campo('gOutros','Outros gastos fora dos cartões (R$)',a.outros?entrada(a.outros):'','0,00')+
      nota('Inclua só despesas avulsas, como Pix ou dinheiro. Deixe de fora faturas, gastos fixos já cadastrados e aportes.')+
      detalhe('Fixos fora dos cartões',din(a.fora))+detalhe('Faturas fechadas',din(a.faturado))+
      (a.previsto?detalhe('Fixos de faturas pendentes',din(a.previsto)):''),
      'Salvar mês',()=>{
        const renda=cent('gRenda',true),outros=cent('gOutros',true)||0;
        const modo=$('gRepetir').value;
        if(modo!=='mes'||renda!==a.renda)M.aplicarRenda(base(),mes,renda,modo,$('gDesde').value);
        dadosMes().outros=outros;
        salvarAlteracao('Mês atualizado');
      });
    const escopo=$('gRepetir');
    escopo.onchange=()=>{
      const modo=escopo.value;
      const retroativo=modo==='antes'||modo==='ambos';
      $('gIntervalo').hidden=!retroativo;
      $('gDesde').disabled=!retroativo;
      $('gComoRepete').textContent=modo==='mes'?
        (padrao===null?'Os gastos avulsos valem só para este mês.':'A renda padrão dos próximos meses continua em '+din(padrao)+'.'):
        modo==='parar'?'A repetição termina aqui. Rendas já lançadas serão mantidas.':
        'Só a renda se repete. Valores preenchidos manualmente em outros meses serão mantidos.';
      if(retroativo)movimento.entrar($('gIntervalo'));
    };
    escopo.onchange();
  }
  function cartao(id){
    const c=base().cartoes.find(c=>c.id===id);
    const opcoes=BANCOS.filter(b=>!['Outro','Tesouro Direto'].includes(b.n));
    painel(c?'Editar cartão':'Novo cartão',
      campo('gBanco','Banco',c?.banco,'Escolha ou digite o banco',false,'list="gBancos"')+
      `<datalist id="gBancos">${opcoes.map(b=>`<option value="${esc(b.n)}"></option>`).join('')}</datalist>
      <div class="g-bancos">${['Santander','Itaú Unibanco','Nubank','Banco Inter','Banco do Brasil','C6 Bank'].map(n=>btn('banco:'+n,marcaBanco(n),'',n)).join('')}</div>`+
      campo('gNome','Nome ou apelido',c?.nome,'Ex. Unique',false,'type="text" inputmode="text" autocapitalize="words"')+
      campo('gTaxa','Pontos por dólar (US$)',c?num(c.taxa):'','0')+
      nota(c?'A taxa padrão vale para novas faturas. Cada fatura fechada mantém sua própria pontuação.':'Use apenas um apelido, sem números do cartão. Use zero se o cartão não pontua. O cadastro começa em '+titulo(mes).toLowerCase()+'.')+
      nota(c?.fim?'Último mês do cartão: '+titulo(c.fim)+'.':'O cartão aparece automaticamente nos próximos meses, sempre com a fatura zerada para preencher.')+
      (c?btn('pausar:'+id,'Pular só este mês','g-link g-centro')+
        opcaoEncerrar(c):''),
      c?'Salvar cartão':'Cadastrar cartão',()=>{
        const banco=texto('gBanco'),nome=texto('gNome'),taxa=numero('gTaxa',4,true)||0;
        if(!banco||!nome)throw Error('Informe o banco e o apelido do cartão.');
        if(!c && base().cartoes.length>=200)throw Error('Limite de cartões atingido.');
        if(taxa>1000)throw Error('Confira os pontos por dólar.');
        const canon=opcoes.find(b=>[b.n,nomesCurtos.get(b.n)].some(n=>n?.toLowerCase()===banco.toLowerCase()))?.n||banco;
        if(base().cartoes.some(x=>x!==c&&x.banco.toLowerCase()===canon.toLowerCase()&&x.nome.toLowerCase()===nome.toLowerCase()&&(!x.fim||x.fim>=mes)))throw Error('Já existe um cartão com esse banco e apelido.');
        if(c)Object.assign(c,{banco:canon,nome,taxa});
        else base().cartoes.push({id:novoId(),banco:canon,nome,taxa,inicio:mes});
        aba='resumo';salvarAlteracao(c?'Cartão atualizado':'Cartão cadastrado');
      });
  }
  function pausar(id){
    const c=ver().cartoes.find(x=>x.id===id);
    if(c.fatura){
      $('gErro').textContent='Já existe uma fatura fechada. Remova a fatura antes de pular este mês.';
      $('gErro').scrollIntoView({block:'nearest'});
      return;
    }
    const aviso=c.fixo?' Os fixos de '+din(c.fixo)+' continuam no total como gastos fora dos cartões neste mês.':'';
    confirmar('Pular '+esc(c.nome)+' em '+titulo(mes).toLowerCase()+'? A pausa vale apenas para este mês.'+aviso,'Pular mês',()=>{
      const d=dadosMes();
      d.pausados=[...(d.pausados||[]),id];
      salvarAlteracao('Cartão pausado neste mês');
    });
  }
  function retomar(id){
    const d=dadosMes();
    d.pausados=d.pausados.filter(chave=>chave!==id);
    if(!d.pausados.length)delete d.pausados;
    salvarAlteracao('Cartão reativado');
  }
  function opcaoEncerrar(c){
    return c.fim===mes&&base().meses[mes]?.faturas[c.id]?nota('Este é o último mês do cartão.'):
      btn('arquivar:'+c.id,'Parar de repetir cartão','g-remover');
  }
  function arquivar(id){
    const c=ver().cartoes.find(x=>x.id===id);
    const ultima=Object.keys(base().meses).filter(m=>base().meses[m].faturas[id]).sort().pop();
    const futuro=ultima>mes;
    const ultimo=futuro?ultima:mes;
    const proximoMes=M.deslocar(ultimo,1);
    const quando=m=>titulo(m).toLowerCase();
    if(futuro&&ultimo===c.fim){
      painel('Cartão já encerrado',nota('A última fatura salva é de '+quando(ultimo)+'. O cartão já deixa de aparecer em '+quando(proximoMes)+'.'));
      return;
    }
    const escolherMes=!c.fatura&&!futuro&&c.fim!==mes;
    const aPartir=c.fim===mes?mes:proximoMes;
    painel('Parar de repetir cartão',
      nota(esc(label(c))+' · '+esc(c.nome))+
      (futuro?nota('Há faturas salvas até '+quando(ultimo)+'. Vamos manter esse histórico.'):'')+
      (escolherMes?`<div class="f"><label for="gRetirar">Remover a partir de</label><select id="gRetirar">
        <option value="${proximoMes}">${titulo(proximoMes)} (próximo mês)</option>
        <option value="${mes}">${titulo(mes)} (este mês)</option></select></div>`:
        nota('O cartão deixará de aparecer a partir de '+quando(aPartir)+'.'))+
      nota('As faturas anteriores ficam no histórico.')+
      (base().fixos.some(f=>f.cartao===id&&(!f.fim||f.fim>=(escolherMes?mes:aPartir)))?
        nota('A partir da remoção, os gastos fixos vinculados continuam em “Fora dos cartões”.'):'')+
      btn('fechar','Cancelar','g-link g-centro'),'Confirmar remoção',()=>{
        const inicio=escolherMes?$('gRetirar').value:aPartir;
        M.encerrarCartao(base(),id,M.deslocar(inicio,-1),novoId);
        filtroId='';salvarAlteracao('Cartão removido a partir de '+quando(inicio));
      });
  }
  function fixo(id,cartaoId,voltar){
    const a=ver(),f=a.fixos.find(x=>x.id===id);
    painel(f?'Editar gasto fixo':'Novo gasto fixo',
      nota(titulo(mes))+campo('gFixo','Descrição',f?.nome,'Ex. iCloud',false)+campo('gValor','Valor (R$)',entrada(f?.valor),'0,00')+
      `<div class="f"><label for="gVinculo">Forma de pagamento</label><select id="gVinculo">
      <option value="">Fora dos cartões</option>${a.cartoes.map(c=>`<option value="${c.id}" ${(f?.cartao||cartaoId)===c.id?'selected':''}>${esc(label(c))} · ${esc(c.nome)}</option>`).join('')}</select></div>
      <div class="f"><label for="gEscopo">Aplicar a</label><select id="gEscopo"><option value="serie">Este mês e os próximos${f?.fim?' até '+titulo(f.fim):''}</option><option value="um">Só este mês</option></select></div>`+
      nota('Se escolher um cartão, este valor será identificado dentro da fatura e contado uma única vez.')+
      (f?btn('removerFixo:'+id,'Remover gasto fixo','g-remover'):''),
      'Salvar gasto fixo',()=>{
        const nome=texto('gFixo'),valor=cent('gValor'),cartao=$('gVinculo').value||null,um=$('gEscopo').value==='um';
        if(!nome||!valor)throw Error('Informe a descrição e um valor maior que zero.');
        const destino=a.cartoes.find(c=>c.id===cartao);
        if(destino?.fim&&!um&&(!f?.fim||destino.fim<f.fim))throw Error('O cartão tem data de encerramento. Escolha só este mês ou outra forma de pagamento.');
        const copia={fixos:base().fixos.slice()};
        M.alterarFixo(copia,mes,id,{nome,valor,cartao},um,novoId);
        if(copia.fixos.length>5000)throw Error('Limite de gastos fixos atingido.');
        base().fixos=copia.fixos;
        salvarAlteracao('Gasto fixo salvo');voltar?.();
      });
    if(f?.pausado)$('gEscopo').value='um';
    if(voltar){
      modal.querySelector('[data-g="fechar"]').onclick=e=>{e.stopPropagation();voltar()};
      modal.oncancel=e=>{e.preventDefault();voltar()};
    }
  }
  function fatura(id,editar=false,rascunho){
    const c=ver().cartoes.find(x=>x.id===id),f=c.fatura;
    const info=`<div class="g-ident">${marcaBanco(c.banco)}<div class="g-esq"><b>${esc(label(c))} · ${esc(c.nome)}</b><small>${titulo(mes)}</small></div>${btn('cartao:'+id,ico('editar',17),'g-link','Editar cartão')}</div>`;
    if(f&&!editar){
      painel('Detalhes da fatura',info+
        `<div class="g-highlight"><small>Fatura fechada</small><strong>${din(f.valor)}</strong>
         <span>${ico('estrela',15)} ${dicaPontos(c)}</span></div>`+
        (f.taxa?nota(f.dolar?num(f.taxa)+' pts/US$ · Dólar a R$ '+num(f.dolar)+' · Sobre o total da fatura':'Adicione a cotação do dólar para estimar os pontos.'):'')+
        `<div class="g-composicao"><i style="width:${f.valor?Math.min(100,100*c.fixo/f.valor):0}%"></i></div>`+
        detalhe('<i class="g-dot"></i> Fixos na fatura',din(c.fixo))+
        detalhe('<i class="g-dot clara"></i> '+(c.resto<0?'Diferença a conferir':'Outros gastos'),din(c.resto))+
        (c.resto<0?nota('Os fixos superam o valor fechado. Confira os vínculos ou créditos. O total considera a fatura informada.'):'')+
        cab('Fixos vinculados','vincular:'+id,'Fixo')+listaFixos(c.vinculados)+
        (c.vinculados.length?nota('Esses fixos já estão incluídos no total da fatura.'):'')+
        btn('editarFatura:'+id,'Editar fatura','cta')+
        btn('apagarFatura:'+id,'Remover fatura','g-remover')+opcaoEncerrar(c));return;
    }
    painel(f?'Editar fatura':'Registrar fatura',info+
      campo('gFatura','Valor fechado da fatura (R$)',entrada(f?.valor),'0,00')+
      `<div class="f2">${campo('gCambio','Dólar em reais',f?.dolar?num(f.dolar):'','Opcional')}${campo('gPontos','Pontos por US$',num(f?.taxa??c.taxa),'0')}</div><div id="gSim"></div>`+
      nota('Use o valor inteiro, incluindo os fixos. Se o cartão não teve gastos, informe zero. A cotação usada pelo banco permite estimar os pontos.')+
      btn('vincular:'+id,ico('mais',16)+' Vincular gasto fixo','g-link')+
      (f?'':btn('pausar:'+id,ico('repetir',16)+' Pular só este mês','g-link g-centro')+opcaoEncerrar(c)),
      'Salvar fatura',()=>{
        const nova=ler();
        dadosMes().faturas[id]=nova;salvarAlteracao('Fatura salva');fatura(id);
      });
    function ler(){
      const valor=cent('gFatura'),taxa=numero('gPontos',4),dolar=numero('gCambio',4,true);
      if(taxa>1000||dolar!==null&&(dolar<0.01||dolar>1000))throw Error('Confira a cotação e os pontos por dólar.');
      return {valor,taxa,dolar};
    }
    function simular(){
      let nova;
      try{nova=ler()}catch{}
      $('gSim').innerHTML=detalhe('Fixos incluídos',din(c.fixo))+detalhe('Outros gastos',din(nova?nova.valor-c.fixo:null))+
        detalhe('Pontos estimados',nova?M.pontos(nova)==null?'Falta cotação':num(M.pontos(nova)):'—')+
        (nova&&nova.valor<c.fixo?nota('Os fixos ultrapassam a fatura. Confira se houve créditos ou se algum vínculo está incorreto.'):'');
    }
    if(rascunho)for(const [campo,v] of Object.entries(rascunho))$(campo).value=v;
    modal.querySelector('form').oninput=simular;simular();
  }

  function saude(){
    const a=ver(),s=a.saude,g=M.geral(base(),atual);
    painel('Saúde financeira',
      `<div class="g-media">
        <b>Média geral${g.n?' · '+duracao(g):''}</b>
        <div class="hideable" style="color:${corNivel(g.saude)}"><strong>${perc(g.saude?.pct)}</strong>${nivel(g.saude)}</div>
        ${ultimoMes(g)}
      </div>`+
      (g.n?detalhe('Sobra média mensal',din(g.saude.saldo/g.n)):'')+
      nota('A média geral divide a soma das sobras pela soma das rendas. Só entram meses com renda informada e todas as faturas fechadas.')+
      cab(titulo(mes))+
      (a.pendentes?nota('Resultado parcial. Ainda há faturas pendentes.'):'')+
      detalhe('Renda líquida',din(a.renda))+detalhe('Total de gastos',din(a.total))+
      detalhe(s?.saldo<0?'Déficit':a.pendentes?'Sobra parcial':'Disponível para investir',din(s?.saldo),'g-forte')+
      (mes!==g.ultimo?.mes?detalhe('Sobra do mês',valorNivel(s)):'')+
      nota('A sobra é a renda líquida menos os gastos. Não representa aportes realizados.')+
      btn('renda',ico('editar',15)+' Editar renda e outros gastos','g-link')+
      cab('Níveis de sobra')+
      niveis.map((n,i)=>`<div class="g-linha"><b style="color:${cores[i]}">${n}</b><span>${limites[i]}</span></div>`).join('')+
      nota('Faixas ilustrativas. O nível considera apenas a relação entre renda e gastos.'));
  }
  function total(){
    const a=ver();
    painel('Composição dos gastos',nota(titulo(mes))+
      detalhe('Faturas fechadas',din(a.faturado))+
      (a.pendentes?detalhe('Fixos de cartões pendentes',din(a.previsto)):'')+
      detalhe('Fixos fora dos cartões',din(a.fora))+
      detalhe('Outros gastos avulsos',din(a.outros))+
      detalhe(a.pendentes?'Total parcial':'Total do mês',din(a.total),'g-forte')+
      nota('Uma fatura fechada substitui a previsão daquele cartão. Os fixos vinculados são detalhados dentro dela.')+
      a.cartoes.map(c=>resumoCartao(c,'fatura:'+c.id)).join('')+
      btn('renda','Editar renda e gastos avulsos','cta'));
  }
  function novo(){
    painel('Novo lançamento',
      linha('escolher','recibo','Preencher fatura','Usar um cartão já cadastrado')+
      linha('cartao','cartao','Cadastrar novo cartão','Banco, apelido e pontos por dólar')+
      linha('fixo','repetir','Gasto fixo','No cartão ou fora dos cartões')+
      linha('renda','dinheiro','Renda e gastos avulsos',titulo(mes)));
  }
  function escolher(){
    painel('Faturas de '+nomeMes(mes).toLowerCase(),ver().cartoes.map(c=>resumoCartao(c,'editarFatura:'+c.id)).join('')+anteriores()+btn('cartao','Cadastrar cartão','cta'));
  }
  function calendario(){
    painel('Escolher mês',`<div class="g-periodo">${btn('ano:-1',ico('volta'),'','Ano anterior')}<b>${ano}</b>${btn('ano:1',ico('avanca'),'','Próximo ano')}</div>
      <div class="g-grid">${mesesPt.map((n,i)=>{const m=ano+'-'+String(i+1).padStart(2,'0');return btn('mes:'+m,n.slice(0,3),m===mes?'g-sel':'')}).join('')}</div>`+btn('mes:'+atual,'Ir ao mês atual','g-link g-centro'));
  }
  function navegar(m){
    if(m<'2000-01'||m>'2099-12')return;
    const direcao=m>mes?1:-1;
    mes=m;modal.close();atualizar();window.scrollTo(0,0);movimento.mes(direcao);
  }
  function acao(e){
    const alvo=e.target.closest('button[data-g]');if(!alvo)return;
    const [k,id]=alvo.dataset.g.split(':');
    if(oculto&&!['aba','periodo','mes','anterior','proximo','ano','calendario','fechar'].includes(k)){
      toast('Toque no olho para ver e editar os valores');return;
    }
    switch(k){
      case 'aba':if(aba!==id){aba=id;modal.close();atualizar();movimento.conteudo(true)}window.scrollTo(0,0);break;
      case 'anterior':navegar(M.deslocar(mes,-1));break;
      case 'proximo':navegar(M.deslocar(mes,1));break;
      case 'calendario':ano=+mes.slice(0,4);calendario();break;
      case 'ano':ano=Math.max(2000,Math.min(2099,ano+Number(id)));calendario();break;
      case 'mes':if(!modal.open)aba='resumo';navegar(id);break;
      case 'periodo':if(periodo!==Number(id)){periodo=Number(id);atualizar();movimento.conteudo(false)}break;
      case 'banco':$('gBanco').value=id;movimento.entrar($('gBanco'),0,3);break;
      case 'total':total();break;
      case 'renda':renda();break;
      case 'saude':saude();break;
      case 'cartao':cartao(id);break;
      case 'pausar':pausar(id);break;
      case 'retomar':retomar(id);break;
      case 'arquivar':arquivar(id);break;
      case 'fixo':fixo(id);break;
      case 'anteriores':painel('Cartões cadastrados',base().cartoes.filter(c=>c.inicio>mes).map(c=>linha('ativar:'+c.id,'cartao',esc(label(c))+' · '+esc(c.nome),'Desde '+titulo(c.inicio))).join(''));break;
      case 'ativar':ativarAnterior(id);break;
      case 'vincular':{
        const rascunho=$('gFatura')?{gFatura:texto('gFatura'),gCambio:texto('gCambio'),gPontos:texto('gPontos')}:null;
        fixo(null,id,()=>fatura(id,!!rascunho,rascunho));break;
      }
      case 'fatura':fatura(id);break;
      case 'editarFatura':fatura(id,true);break;
      case 'escolher':escolher();break;
      case 'apagarFatura':
        confirmar('Apenas a fatura de '+titulo(mes).toLowerCase()+' será removida. Os fixos continuam vinculados como previsão.','Remover fatura',()=>{
          delete dadosMes().faturas[id];salvarAlteracao('Fatura removida');
        });break;
      case 'removerFixo':{
        const um=$('gEscopo').value==='um';
        confirmar('Remover '+esc(ver().fixos.find(f=>f.id===id).nome)+(um?' somente neste mês?':' deste mês em diante, até o fim desta vigência?')+' As faturas fechadas mantêm o total original.','Remover gasto fixo',()=>{
          const copia={fixos:base().fixos.slice()};
          M.alterarFixo(copia,mes,id,null,um,novoId);
          if(copia.fixos.length>5000)throw Error('Limite de gastos fixos atingido.');
          base().fixos=copia.fixos;salvarAlteracao('Gasto fixo removido');
        });break;
      }
      case 'fechar':modal.close();break;
    }
  }
  [raiz,modal,topo].forEach(el=>el.addEventListener('click',acao));
  raiz.addEventListener('change',e=>{if(e.target.id==='gFiltro'){filtroId=e.target.value;atualizar();movimento.conteudo(false)}});
  return {ativar,atualizar,novo:()=>oculto?toast('Toque no olho para ver e editar os valores'):novo()};
})();

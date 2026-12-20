/* Valores em centavos. Cada fatura conserva a regra de pontos do fechamento. */
const FinaceGastos = (() => {
  const vazio=()=>({cartoes:[],fixos:[],meses:{}});
  const soma=(itens,valor)=>itens.reduce((s,x)=>s+valor(x),0);
  const deslocar=(mes,n)=>{
    const [ano,m]=mes.split('-').map(Number);
    return new Date(Date.UTC(ano,m-1+n,1)).toISOString().slice(0,7);
  };
  const ativo=(x,mes)=>x.inicio<=mes&&(!x.fim||x.fim>=mes);
  const pontos=f=>!f?null:!f.taxa||!f.valor?0:f.dolar?Math.round(f.valor*f.taxa/(100*f.dolar)):null;
  function saude(renda,total){
    if(renda==null)return null;
    const saldo=renda-total;
    const pct=renda>0?saldo*100/renda:null;
    const nivel=saldo<0?0:pct==null?null:pct<10?1:pct<20?2:pct<35?3:4;
    return {saldo,pct,nivel};
  }
  function registro(base,mes){
    return base.meses[mes]??={renda:null,outros:0,faturas:{}};
  }
  // A última instrução vale para os meses seguintes até o próximo reajuste ou encerramento.
  function rendaSeguinte(base,mes){
    let origem='';
    for(const m of Object.keys(base.meses)){
      if(m<=mes && m>origem && base.meses[m].rendaSeguinte!==undefined)origem=m;
    }
    return base.meses[origem]?.rendaSeguinte??null;
  }
  function rendaEm(base,mes){
    const d=base.meses[mes];
    if(d?.semRenda)return null;
    return d?.renda??rendaSeguinte(base,deslocar(mes,-1));
  }
  function aplicarRenda(base,mes,valor,modo,desde){
    const anteriores=modo==='antes'||modo==='ambos';
    const proximos=modo==='depois'||modo==='ambos';
    if((anteriores||proximos)&&valor===null)throw Error('Informe a renda que deseja repetir.');
    if(anteriores&&(!/^20\d\d-(0[1-9]|1[0-2])$/.test(desde)||desde>=mes))
      throw Error('Escolha um mês anterior ao mês selecionado.');
    const d=registro(base,mes);
    d.renda=valor;
    if(valor===null&&rendaSeguinte(base,deslocar(mes,-1))!==null)d.semRenda=true;
    else delete d.semRenda;
    if(proximos)d.rendaSeguinte=valor;
    if(modo==='parar')d.rendaSeguinte=null;
    if(anteriores){
      for(let m=desde;m<mes;m=deslocar(m,1)){
        if(rendaEm(base,m)===null&&!base.meses[m]?.semRenda)registro(base,m).renda=valor;
      }
    }
  }
  function resumo(base,mes){
    const {outros=0,faturas={},pausados=[]}=base.meses[mes]||{};
    const renda=rendaEm(base,mes);
    // Uma pausa altera só a forma de pagamento prevista neste mês.
    const fixos=base.fixos.filter(x=>ativo(x,mes)).map(x=>
      pausados.includes(x.cartao)?{...x,cartao:null,pausado:true}:x);
    const fora=soma(fixos.filter(x=>!x.cartao),x=>x.valor);
    const cartoes=base.cartoes.filter(c=>ativo(c,mes)&&!pausados.includes(c.id)).map(c=>{
      const fatura=faturas[c.id]||null;
      const vinculados=fixos.filter(x=>x.cartao===c.id);
      const fixo=soma(vinculados,x=>x.valor);
      const resto=fatura?fatura.valor-fixo:null;
      // O cadastro se repete. Só uma fatura informada, mesmo de valor zero, fecha o mês.
      return {...c,fatura,valorFatura:fatura?.valor??0,vinculados,fixo,resto,pontos:pontos(fatura)};
    });
    const fechado=cartoes.filter(c=>c.fatura);
    const pendentes=cartoes.length-fechado.length;
    const faturado=soma(fechado,c=>c.fatura.valor);
    // Na ausência de fatura, provisionar só o que já sabemos. Ao fechar, substituímos a provisão.
    const previsto=soma(cartoes.filter(c=>!c.fatura),c=>c.fixo);
    const total=faturado+previsto+fora+outros;
    const pts=soma(fechado,c=>c.pontos||0);
    const semCambio=fechado.filter(c=>c.pontos===null).length;
    const informado=!!base.meses[mes]||fixos.length>0;
    return {mes,cartoes,fixos,fora,outros,renda,pendentes,faturado,previsto,total,pts,semCambio,
      informado,saude:saude(renda,total),completo:!pendentes&&renda!==null};
  }
  function geral(base,ate){
    const meses=Object.keys(base.meses).filter(m=>m<=ate).map(m=>resumo(base,m)).filter(m=>m.completo);
    const renda=soma(meses,x=>x.renda),total=soma(meses,x=>x.total);
    const ultimo=meses.reduce((recente,x)=>!recente||x.mes>recente.mes?x:recente,null);
    return {n:meses.length,renda,total,ultimo,saude:meses.length?saude(renda,total):null};
  }
  // Dividir a vigência do fixo deixa intactos os outros meses e reajustes já programados.
  function alterarFixo(base,mes,id,novo,soMes,gerarId){
    const anterior=base.fixos.find(f=>f.id===id);
    if(anterior){
      base.fixos=base.fixos.filter(f=>f!==anterior);
      if(anterior.inicio<mes)base.fixos.push({...anterior,fim:deslocar(mes,-1)});
      if(soMes&&(!anterior.fim||anterior.fim>mes))
        base.fixos.push({...anterior,id:gerarId(),inicio:deslocar(mes,1)});
    }
    if(novo)base.fixos.push({...novo,id:gerarId(),inicio:mes,fim:soMes?mes:anterior?.fim||null});
  }
  function encerrarCartao(base,id,ultimo,gerarId){
    const c=base.cartoes.find(x=>x.id===id);
    if(!c||ultimo<deslocar(c.inicio,-1)||(c.fim&&ultimo>c.fim))throw Error('Confira o mês de encerramento.');
    const posteriores=Object.entries(base.meses).filter(([m])=>m>ultimo);
    if(posteriores.some(([,d])=>d.faturas[id]))throw Error('Há uma fatura salva depois desse mês.');
    // Conservar o vínculo nas faturas antigas e manter a despesa nos meses seguintes.
    const fixos=base.fixos.flatMap(f=>{
      if(f.cartao!==id||(f.fim&&f.fim<=ultimo))return [f];
      if(f.inicio>ultimo)return [{...f,cartao:null}];
      return [{...f,fim:ultimo},{...f,id:gerarId(),inicio:deslocar(ultimo,1),cartao:null}];
    });
    if(fixos.length>5000)throw Error('Limite de gastos fixos atingido.');
    base.fixos=fixos;
    if(ultimo<c.inicio)base.cartoes=base.cartoes.filter(x=>x!==c);
    else c.fim=ultimo;
    for(const [,d] of posteriores){
      if(!d.pausados?.includes(id))continue;
      d.pausados=d.pausados.filter(chave=>chave!==id);
      if(!d.pausados.length)delete d.pausados;
    }
  }
  return {vazio,soma,deslocar,ativo,pontos,saude,resumo,geral,alterarFixo,registro,aplicarRenda,rendaSeguinte,encerrarCartao};
})();

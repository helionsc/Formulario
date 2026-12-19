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
  function resumo(base,mes){
    const {renda=null,outros=0,faturas={}}=base.meses[mes]||{};
    const fixos=base.fixos.filter(x=>ativo(x,mes));
    const fora=soma(fixos.filter(x=>!x.cartao),x=>x.valor);
    const cartoes=base.cartoes.filter(c=>ativo(c,mes)).map(c=>{
      const fatura=faturas[c.id]||null;
      const vinculados=fixos.filter(x=>x.cartao===c.id);
      const fixo=soma(vinculados,x=>x.valor);
      const resto=fatura?fatura.valor-fixo:null;
      return {...c,fatura,vinculados,fixo,resto,pontos:pontos(fatura)};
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
  return {vazio,soma,deslocar,ativo,pontos,saude,resumo,geral,alterarFixo};
})();

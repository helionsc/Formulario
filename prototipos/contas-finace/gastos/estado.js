let GASTOS=FinaceGastos.vazio();
let renderGastos=()=>{};

function validarGastos(raw){
  if(raw===undefined)return FinaceGastos.vazio();
  const exigir=ok=>{if(!ok)throw Error('Dados de gastos inválidos.')};
  const objeto=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
  const campos=(x,nomes)=>exigir(objeto(x)&&Object.keys(x).every(k=>nomes.includes(k)));
  const mes=m=>typeof m==='string'&&/^20\d\d-(0[1-9]|1[0-2])$/.test(m);
  const dinheiro=v=>Number.isSafeInteger(v)&&v>=0&&v<=99999999900;
  const texto=t=>typeof t==='string'&&t.trim()&&t.length<=45&&!/[\x00-\x1f]/.test(t);
  const taxa=t=>Number.isFinite(t)&&t>=0&&t<=1000;
  const ids=new Set(),cartoes=new Map();
  campos(raw,['cartoes','fixos','meses']);
  exigir(Array.isArray(raw.cartoes)&&raw.cartoes.length<=200&&Array.isArray(raw.fixos)&&raw.fixos.length<=5000&&objeto(raw.meses));
  function cadastro(x,extras){
    campos(x,['id','nome','inicio','fim',...extras]);
    exigir(typeof x.id==='string'&&eUUID(x.id)&&!ids.has(x.id)&&texto(x.nome));
    exigir(mes(x.inicio)&&(x.fim==null||mes(x.fim)&&x.fim>=x.inicio));
    ids.add(x.id);
  }
  for(const c of raw.cartoes){
    cadastro(c,['banco','taxa']);
    exigir(texto(c.banco)&&taxa(c.taxa));
    cartoes.set(c.id,c);
  }
  for(const f of raw.fixos){
    cadastro(f,['valor','cartao']);
    exigir(dinheiro(f.valor)&&f.valor>0);
    if(f.cartao!==null){
      const c=cartoes.get(f.cartao);
      exigir(c&&FinaceGastos.ativo(c,f.inicio)&&(!c.fim||f.fim&&c.fim>=f.fim));
    }
  }
  for(const [m,d] of Object.entries(raw.meses)){
    campos(d,['renda','outros','faturas','pausados','rendaSeguinte','semRenda']);
    exigir(mes(m)&&(d.renda===null||dinheiro(d.renda))&&dinheiro(d.outros)&&objeto(d.faturas));
    if(d.rendaSeguinte!==undefined)exigir(d.rendaSeguinte===null||dinheiro(d.rendaSeguinte));
    if(d.semRenda!==undefined)exigir(d.semRenda===true&&d.renda===null);
    if(d.pausados!==undefined){
      exigir(Array.isArray(d.pausados)&&d.pausados.length<=cartoes.size&&new Set(d.pausados).size===d.pausados.length);
      for(const id of d.pausados)exigir(cartoes.has(id)&&FinaceGastos.ativo(cartoes.get(id),m)&&!d.faturas[id]);
    }
    for(const [id,f] of Object.entries(d.faturas)){
      campos(f,['valor','taxa','dolar']);
      exigir(cartoes.has(id)&&FinaceGastos.ativo(cartoes.get(id),m)&&dinheiro(f.valor)&&taxa(f.taxa));
      exigir(f.dolar===null||taxa(f.dolar)&&f.dolar>=.01);
    }
  }
  return raw;
}

// O banco pode reordenar as chaves de objetos ao armazenar o JSON.
function mesmosGastos(a,b){
  const ordenar=(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
    Object.fromEntries(Object.keys(v).sort().map(n=>[n,v[n]])):v;
  return JSON.stringify(a,ordenar)===JSON.stringify(b,ordenar);
}
function receberGastos(novos){
  if(mesmosGastos(GASTOS,novos))return;
  const modal=$('gModal');
  if(modal?.open===true){
    modal.close();
    toast('Os gastos foram atualizados em outro aparelho. Confira os valores antes de editar.');
  }
  GASTOS=novos;
}

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {pathToFileURL,fileURLToPath} from 'node:url';

const root=path.dirname(fileURLToPath(import.meta.url));
const project=path.resolve(root,'../..');
const mirror=path.join(project,'github-formulario');
const original=fs.existsSync(mirror)?mirror:project;
const html=fs.readFileSync(path.join(root,'web/app.html'),'utf8');
const {source}=JSON.parse(fs.readFileSync(path.join(root,'origem.json'),'utf8'));
const published=fs.readFileSync(path.resolve(project,source),'utf8');
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'finace-app-test-'));
try{
  fs.writeFileSync(path.join(temporary,'index.html'),html);
  fs.cpSync(path.join(original,'auditoria'),path.join(temporary,'auditoria'),{recursive:true});
  for(const name of ['testes.mjs','conferencia-rendimento.mjs','conferencia-liquido.mjs','conferencia-virada.mjs','conferencia-backup.mjs','conferencia-menu.mjs']){
    let code=fs.readFileSync(path.join(original,name),'utf8');
    if(name==='testes.mjs'){
      code=code.replace('vm.runInContext(semBoot,ctx);',`ctx.protoStorage=ctx.localStorage;ctx.protoSessionStorage=ctx.sessionStorage;ctx.window.FINACE_PROTOTIPO={wallet:'fd16aef7-d4c4-442b-8594-d36f7f00755b',email:'ana@finace.test',user:'test-user',csrf:'test-csrf'};vm.runInContext(semBoot,ctx);`);
      code=code.replace("request.opts.headers['x-carteira']","request.opts.headers['X-Wallet']");
    }
    if(name==='conferencia-backup.mjs'){
      code=code.replace("a.run('sincronizar=async()=>{};');","a.run('sincronizar=async()=>{};confirmarImportacao=async()=>true;');");
      code=code.replace("a.set('arquivoBackup',{text,size:Buffer.byteLength(text)});\n  a.run('importar(arquivoBackup);');\n  return a.run('STORE_FILA');","a.ctx.arquivoBackup={text:async()=>text,size:Buffer.byteLength(text)};\n  return a.run('importar(arquivoBackup);');");
    }
    fs.writeFileSync(path.join(temporary,name),code);
  }
  await import(pathToFileURL(path.join(temporary,'conferencia-menu.mjs')));
  const {ambiente,pos,idA,idB}=await import(pathToFileURL(path.join(temporary,'testes.mjs')));
  let count=0;
  async function test(name,fn){await fn();count++;console.log('✓ Contas e migração: '+name);}
  const setup=()=>{const a=ambiente();a.run('sincronizar=async()=>{};');a.set('carteira',[pos(idA,'Banco Inter')]);return a;};
  const file=obj=>({size:100,text:async()=>JSON.stringify(obj)});
  await test('Cancelar a revisão não altera carteira, histórico ou cópia anterior',async()=>{
    const a=setup(),before=a.run('JSON.stringify(estadoLocal())');a.run('confirmarImportacao=async()=>false;');
    a.ctx.file=file({carteira:[pos(idB,'Itaú Unibanco',8000)]});await a.run('importar(file)');
    assert.equal(a.run('JSON.stringify(estadoLocal())'),before);assert.equal(a.storage.has('carteira-recuperacao-v2'),false);
  });
  await test('Premissas inválidas são recusadas antes de alterar dados ou abrir confirmação',async()=>{
    const a=setup(),before=a.run('JSON.stringify(estadoLocal())');a.ctx.confirmations=0;a.run('confirmarImportacao=async()=>{confirmations++;return true;};');
    a.ctx.file=file({carteira:[pos(idB,'Itaú Unibanco')],premissas:{ipca:9000,selic12:14}});await a.run('importar(file)');
    assert.equal(a.ctx.confirmations,0);assert.equal(a.run('JSON.stringify(estadoLocal())'),before);
  });
  await test('Importação confirmada preserva cópia anterior antes de substituir aplicações',async()=>{
    const a=setup();a.run('confirmarImportacao=async()=>true;');a.ctx.file=file({carteira:[pos(idB,'Itaú Unibanco',8000)]});await a.run('importar(file)');
    assert.equal(a.run('carteira[0].id'),idB);assert.equal(JSON.parse(a.storage.get('carteira-recuperacao-v2')).carteira[0].id,idA);
  });
  await test('Backup anterior preserva os gastos e cópia nova recupera a renda',async()=>{
    const a=setup();
    a.run("confirmarImportacao=async()=>true; GASTOS.meses['2026-10']={renda:500000,outros:100,faturas:{}};");
    a.ctx.file=file({carteira:[]});
    await a.run('importar(file)');
    assert.equal(a.run("estadoLocal().gastos.meses['2026-10'].renda"),500000);
    a.run("GASTOS.meses['2026-10'].renda=0;");
    a.ctx.file=file(JSON.parse(a.storage.get('carteira-recuperacao-v2')));
    await a.run('importar(file)');
    assert.equal(a.run("GASTOS.meses['2026-10'].renda"),500000);
  });
  await test('Gastos inválidos são recusados antes de substituir investimentos',async()=>{
    const a=setup(),antes=a.run('JSON.stringify(estadoLocal())');
    a.run("confirmarImportacao=async()=>true;");
    a.ctx.file=file({carteira:[],gastos:{cartoes:[],fixos:[],meses:{'2026-10':{renda:0,outros:-100,faturas:{}}}}});
    await a.run('importar(file)');
    assert.equal(a.run('JSON.stringify(estadoLocal())'),antes);
  });
  await test('Gastos abre na web, no Android 1.1 e no iOS com a integração da 1.0.4',()=>{
    const js=fs.readFileSync(path.join(root,'web/conta.js'),'utf8');
    const logica=js.slice(js.indexOf('const integracaoIOS='),js.indexOf('const tutorialPages='));
    const usaGastos=(window,userAgent='')=>vm.runInNewContext(logica+'mostrarGastos',{window,navigator:{userAgent}});
    const ios={webkit:{messageHandlers:{finaceExport:{}}}};
    assert.equal(usaGastos(ios),false);
    assert.equal(usaGastos({...ios,finaceGastosIOS:true}),true);
    assert.equal(usaGastos({webkit:{messageHandlers:{finaceExport:{},finaceLoading:{},finaceSettings:{},finaceIcon:{}}}}),true);
    assert.equal(usaGastos({}),true);
    assert.equal(usaGastos({},'Android; wv)'),false);
    assert.equal(usaGastos({},'Android; wv) FinaceAndroid/1.1.0'),true);
  });
  await test('Renda repetida respeita exceções, datas e valores manuais',()=>{
    const M=setup().run('FinaceGastos'),base=M.vazio();
    const renda=m=>M.resumo(base,m).renda;
    M.registro(base,'2026-11').renda=0;
    M.registro(base,'2027-02').renda=650000;
    M.registro(base,'2026-10').outros=10000;
    M.aplicarRenda(base,'2026-12',500000,'ambos','2026-10');
    assert.equal(renda('2026-09'),null);
    assert.equal(renda('2026-10'),500000);
    assert.equal(base.meses['2026-10'].outros,10000);
    assert.equal(renda('2026-11'),0);
    assert.equal(renda('2027-01'),500000);
    assert.equal(renda('2027-02'),650000);
    M.aplicarRenda(base,'2027-03',450000,'mes');
    assert.equal(renda('2027-04'),500000);
    M.aplicarRenda(base,'2027-04',500000,'parar');
    assert.equal(renda('2027-05'),null);
  });
  await test('Cartões de novembro reaparecem zerados até abril sem criar faturas ou meses fictícios',()=>{
    const M=setup().run('FinaceGastos'),base=M.vazio();
    for(const id of [idA,idB])base.cartoes.push({id,inicio:'2026-11',taxa:2});
    M.registro(base,'2026-11').faturas[idA]={valor:100000,taxa:2,dolar:5};
    assert.equal(M.resumo(base,'2026-10').cartoes.length,0);
    for(const mes of ['2026-12','2027-01','2027-02','2027-03','2027-04']){
      const a=M.resumo(base,mes);
      assert.equal(a.cartoes.length,2);
      assert.ok(a.cartoes.every(c=>c.valorFatura===0&&c.fatura===null&&c.taxa===2));
      assert.equal(a.pendentes,2);
      assert.equal(a.pts,0);
      assert.equal(a.total,0);
    }
    assert.deepEqual(Object.keys(base.meses),['2026-11']);
    M.registro(base,'2027-02').faturas[idA]={valor:0,taxa:2,dolar:null};
    assert.equal(M.resumo(base,'2027-02').pendentes,1);
    assert.throws(()=>M.encerrarCartao(base,idA,'2027-01'),/fatura salva/);
    M.encerrarCartao(base,idA,'2027-02');
    assert.equal(M.resumo(base,'2026-11').faturado,100000);
    assert.equal(M.resumo(base,'2027-02').cartoes.length,2);
    assert.equal(M.resumo(base,'2027-03').cartoes.length,1);
    assert.equal(M.resumo(base,'2027-04').cartoes[0].id,idB);
  });
  await test('Encerramento mantém o histórico e transfere fixos futuros sem duplicar nem perder reajustes',()=>{
    const a=setup(),M=a.run('FinaceGastos'),base=M.vazio(),uuid=a.run('novoId');
    base.cartoes.push({id:idA,inicio:'2026-11',nome:'Unique',banco:'Santander',taxa:2});
    base.fixos.push({id:idB,cartao:idA,nome:'Água',inicio:'2026-11',fim:'2027-03',valor:10000},
      {id:uuid(),cartao:idA,nome:'Água',inicio:'2027-04',valor:12000});
    M.registro(base,'2027-01').faturas[idA]={valor:20000,taxa:2,dolar:5};
    M.registro(base,'2027-03').pausados=[idA];
    M.encerrarCartao(base,idA,'2027-01',uuid);
    assert.equal(M.resumo(base,'2027-01').cartoes[0].fixo,10000);
    assert.equal(M.resumo(base,'2027-01').total,20000);
    assert.equal(M.resumo(base,'2027-02').fora,10000);
    assert.equal(M.resumo(base,'2027-03').total,10000);
    assert.equal(M.resumo(base,'2027-04').total,12000);
    assert.equal(base.meses['2027-03'].pausados,undefined);
    a.run('validarGastos')(base);
  });
  await test('Pausa do cartão vale por um mês, sem duplicar ou perder o fixo',()=>{
    const M=setup().run('FinaceGastos'),base=M.vazio();
    base.cartoes.push({id:idA,inicio:'2026-11'});
    base.fixos.push({cartao:idA,valor:6700,inicio:'2026-11'});
    M.registro(base,'2026-12').pausados=[idA];
    const pausa=M.resumo(base,'2026-12');
    assert.equal(pausa.cartoes.length,0);
    assert.equal(pausa.pendentes,0);
    assert.equal(pausa.total,6700);
    assert.equal(pausa.fora,6700);
    for(const mes of ['2026-11','2027-01']){
      const normal=M.resumo(base,mes);
      assert.equal(normal.cartoes[0].fixo,6700);
      assert.equal(normal.total,6700);
      assert.equal(normal.fora,0);
    }
  });
  await test('Cache de contas e carteiras diferentes usa espaços separados',()=>{
    const script=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)][0][1];
    const map=new Map();
    const storage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
    const make=(user,wallet)=>{
      const ctx=vm.createContext({window:{},localStorage:storage,sessionStorage:storage});
      vm.runInContext(script.replace('/*__PROTOTYPE_BOOT__*/null',JSON.stringify({user,wallet})),ctx);return ctx;
    };
    const a=make('ana','carteira-a'),b=make('bruno','carteira-b'),shared=make('bruno','carteira-a');
    vm.runInContext("protoStorage.setItem('carteira-rf-v1','apenas-ana')",a);
    assert.equal(vm.runInContext("protoStorage.getItem('carteira-rf-v1')",b),null);
    assert.equal(vm.runInContext("protoStorage.getItem('carteira-rf-v1')",shared),null);
    assert.equal(vm.runInContext("protoStorage.getItem('carteira-rf-v1')",make('ana','carteira-a')),'apenas-ana');
    assert.equal(map.has('carteira-rf-v1'),false);
  });
  await test('Código antigo de link de acesso e chaves do Supabase não entram na prévia',()=>{
    assert.ok(!html.includes('supabase.co'));assert.ok(!html.includes('SB_KEY'));
    assert.ok(!html.includes("location.hash.match(/c="));assert.ok(!html.includes("'#c='"));
  });
  await test('Calendário, fator diário, impostos e diário permanecem idênticos à versão publicada',()=>{
    for(const [from,to] of [
      ['const D = s =>','/* ============================================================\n   6.'],
      ['function motivoDiaSemRendimento(','$(\'pillDay\').onclick']
    ]){
      const left=published.indexOf(from),right=published.indexOf(to,left);
      const candidateLeft=html.indexOf(from),candidateRight=html.indexOf(to,candidateLeft);
      assert.ok(left>=0&&right>left&&candidateLeft>=0&&candidateRight>candidateLeft);
      // O detalhe do dia passou a usar o mesmo ícone da lista de aplicações.
      const referencia = published.slice(left,right).replace(
        '<span class="diario-av" style="background:${cor(b.banco)}">${esc(sigla(b.banco))}</span>',
        '${marcaBanco(b.banco)}'
      );
      assert.equal(html.slice(candidateLeft,candidateRight),referencia);
    }
  });
  console.log(`\n130 verificações anteriores + ${count} verificações novas do app passaram na cópia do protótipo.`);
}finally{fs.rmSync(temporary,{recursive:true,force:true});}

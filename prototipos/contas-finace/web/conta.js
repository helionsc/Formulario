'use strict';
const $=id=>document.getElementById(id);
let session=null,wallet=null,challenge=null,deleteChallenge=null,pendingAction=null,appReady=false;
let config={auth_mode:'supabase',configured:false,resend_seconds:60,account_deletion_available:false},resendUntil=0;
const checkpoints=new Map();
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('finace-prototipo-contas'):null;

async function api(path,{method='GET',body,scope=wallet}={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  try{
    const r=await fetch(path,{method,credentials:'same-origin',cache:'no-store',signal:controller.signal,
      headers:{'Content-Type':'application/json','X-Prototype':'local','X-CSRF-Token':session?.csrf||'','X-Wallet':scope||''},
      ...(body===undefined?{}:{body:JSON.stringify(body)})});
    const data=await r.json();
    if(!r.ok){const e=new Error(data.error||'Não foi possível concluir.');e.status=r.status;throw e;}
    return data;
  }finally{clearTimeout(timer);}
}
function message(id,text=''){$(id).textContent=text;}
async function action(button,messageId,fn){
  button.disabled=true;message(messageId);
  try{await fn();}catch(e){message(messageId,e.name==='AbortError'?'O servidor local não respondeu. Tente novamente.':e.message);}
  finally{button.disabled=false;updateResend();}
}
function demo(){return config.auth_mode==='demo';}
function updateResend(){
  const seconds=Math.max(0,Math.ceil((resendUntil-Date.now())/1000));
  $('resend').disabled=seconds>0;$('resend').textContent=seconds?`Novo código em ${seconds}s`:'Novo código';
}
function configureAccess(){
  $('testAccounts').hidden=!demo();$('demoCodeBox').hidden=true;
  $('emailForm').querySelector('button[type="submit"]').disabled=!config.configured;
  $('emailLabel').textContent=demo()?'E-mail de teste':'Seu e-mail';
  $('emailHelp').textContent=demo()?'Use um endereço terminado em .test. Nenhum e-mail será enviado.':'Enviaremos um código para confirmar que este e-mail é seu. Não precisa criar uma senha.';
  if(demo()&&!$('email').value)$('email').value='ana@finace.test';
  $('codeDelivery').hidden=demo();$('openDelete').hidden=!config.account_deletion_available;
  document.querySelector('.testing-card').hidden=!demo();
  $('accessPrivacy').firstChild.textContent=demo()?'Esta demonstração usa contas .test e guarda dados neste computador. ':'A confirmação do e-mail usa o Supabase. As aplicações desta prévia ficam neste computador; use valores fictícios. ';
  if(config.cloud_wallet){
    $('accessPrivacy').firstChild.textContent=config.production_wallet
      ? 'A carteira é salva no Supabase e fica vinculada à sua conta. '
      : 'Sua carteira de teste é salva no Supabase e fica vinculada ao seu e-mail. Use valores fictícios. ';
    $('sharingHelp').closest('.card').hidden=true;
    $('accountEmail').nextElementSibling.textContent=config.online_wallet
      ? 'Entre com o mesmo e-mail em outro aparelho para recuperar a sua carteira.'
      : 'Entre com o mesmo e-mail em outro navegador da prévia para recuperar a carteira de teste.';
  }
  $('inviteEmail').value=demo()?'bruno@finace.test':'';
  $('inviteEmail').placeholder=demo()?'pessoa@finace.test':'pessoa@email.com';
  $('openDemo').hidden=!demo();
  $('deleteScope').textContent=demo()
    ? 'Esta prévia apaga somente a conta fictícia e os dados de teste neste computador.'
    : 'A exclusão remove sua identidade, a carteira vinculada e as versões anteriores do serviço.';
  $('previewMode').textContent=demo()?'PRÉVIA LOCAL · DADOS FICTÍCIOS':'CONTA FINACE';
}
let loadingDelay=null,loadingExit=null;
let offerTutorial=false,tutorialStep=0;

// A carteira online também funciona no iOS com a integração da versão 1.0.4.
const integracaoIOS=window.webkit?.messageHandlers;
const androidAnterior=/; wv\)/.test(navigator.userAgent)&&!navigator.userAgent.includes('FinaceAndroid/');
const mostrarGastos=!androidAnterior&&(!integracaoIOS?.finaceExport||window.finaceGastosIOS===true||
  !!(integracaoIOS.finaceLoading&&integracaoIOS.finaceSettings&&integracaoIOS.finaceIcon));
const tutorialPages=[
  ['Comece pela carteira', 'Na aba Carteira, veja o saldo líquido estimado, os rendimentos diários e quanto falta para a próxima meta de patrimônio.'],
  ['Cadastre uma aplicação', 'Toque em Aplicar e informe o banco, o valor, a data e a taxa do investimento. Depois, abra a aplicação para registrar aportes e resgates.'],
  ['Acompanhe seus investimentos', 'Em Evolução, veja o histórico da carteira. Em Projeção, simule cenários futuros com as premissas que você escolher.'],
  ...(mostrarGastos?[['Veja quanto sobrou', 'Em Gastos, informe a renda, cadastre os cartões e registre as faturas fechadas. Vincule os fixos à fatura para contá-los uma única vez.']]:[]),
  ['Leve seus dados com você', 'Em Dados, importe ou exporte um backup JSON. Você também pode rever este tutorial nessa aba.'],
];
const tutorial=$('tutorial');

function renderTutorial(){
  const [title,description]=tutorialPages[tutorialStep];
  $('tutorialStep').textContent=`Etapa ${tutorialStep+1} de ${tutorialPages.length}`;
  $('tutorialTitle').textContent=title;
  $('tutorialDescription').textContent=description;
  $('tutorialBack').hidden=tutorialStep===0;
  $('tutorialNext').textContent=tutorialStep===tutorialPages.length-1?'Concluir':'Continuar';
}

function openTutorial(){
  if(!session||!appReady||$('appContainer').hidden||tutorial.open)return;
  offerTutorial=false;
  tutorialStep=0;
  renderTutorial();
  tutorial.showModal();
}

$('tutorialSkip').onclick=()=>tutorial.close();
$('tutorialBack').onclick=()=>{
  tutorialStep--;
  renderTutorial();
  if(tutorialStep===0)$('tutorialNext').focus();
};
$('tutorialNext').onclick=()=>{
  if(tutorialStep===tutorialPages.length-1){tutorial.close();return;}
  tutorialStep++;
  renderTutorial();
};
function beginLoading(){
  clearTimeout(loadingDelay);clearTimeout(loadingExit);
  const layer=$('loading');layer.hidden=false;layer.inert=false;layer.removeAttribute('aria-hidden');layer.classList.remove('is-leaving');
  $('loadingText').textContent='Preparando seu espaço';$('loadingRetry').hidden=true;
  loadingDelay=setTimeout(()=>{
    $('loadingText').textContent='A conexão está demorando um pouco. Confira sua internet.';
    $('loadingRetry').hidden=false;
  },8000);
}
function finishLoading(){
  clearTimeout(loadingDelay);clearTimeout(loadingExit);
  const layer=$('loading');if(layer.hidden)return;
  layer.classList.add('is-leaving');layer.inert=true;layer.setAttribute('aria-hidden','true');
  const delay=window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:180;
  loadingExit=setTimeout(()=>{layer.hidden=true;},delay);
}
function screen(name){
  for(const id of ['login','account','appContainer'])$(id).hidden=id!==name;
  if(name==='loading'||(name==='appContainer'&&!appReady))beginLoading();else finishLoading();
  document.body.style.overflow=name==='appContainer'?'hidden':'';
  if(name!=='appContainer')window.scrollTo(0,0);
}
$('loadingRetry').onclick=()=>location.reload();
$('retryConnection').onclick=()=>location.reload();
function clearCache(prefix='finace-teste:'){
  for(const storage of [localStorage,sessionStorage]){
    for(let i=storage.length-1;i>=0;i--){const key=storage.key(i);if(key?.startsWith(prefix))storage.removeItem(key);}
  }
}
function resetFrame(){
  if(tutorial.open)tutorial.close();
  offerTutorial=false;
  $('appFrame').removeAttribute('src');delete $('appFrame').dataset.wallet;pendingAction=null;appReady=false;
}
function loginScreen(note=''){
  $('retryConnection').hidden=true;
  resetFrame();session=null;wallet=null;challenge=null;
  $('emailForm').hidden=false;$('codeForm').hidden=true;
  $('stepLabel').textContent='01 / SUA CONTA';$('accessTitle').textContent='Entre no seu ritmo.';
  $('accessSubtitle').textContent=demo()?'Use um e-mail de teste para conhecer a nova experiência.':'Entre ou crie sua conta confirmando seu e-mail.';
  resendUntil=0;updateResend();configureAccess();
  message('loginMessage',note);screen('login');
}
async function refreshSession(){
  const previousUser=session?.user?.id;
  session=await api('/api/session');
  if(previousUser&&previousUser!==session.user.id){resetFrame();clearCache();}
  const remembered=sessionStorage.getItem('finace-teste:selected:'+session.user.id);
  if(!session.wallets.some(w=>w.id===wallet))wallet=session.wallets.find(w=>w.id===remembered)?.id||session.wallets[0]?.id;
  return session;
}
function sendFrame(type,extra={}){
  if($('appFrame').dataset.wallet)$('appFrame').contentWindow.postMessage({type,...extra},location.origin);
}
function checkpoint(){
  if(!$('appFrame').dataset.wallet)return Promise.resolve(false);
  return new Promise(resolve=>{
    const id=crypto.randomUUID();
    const timer=setTimeout(()=>{checkpoints.delete(id);resolve(true);},15000);
    checkpoints.set(id,pending=>{clearTimeout(timer);resolve(pending);});
    sendFrame('proto:checkpoint',{id});
  });
}
async function requireSaved(){
  if(await checkpoint())throw new Error('Há alterações locais aguardando envio. Volte à carteira e toque em Reconectar antes de sair, trocar a carteira ou restaurar dados. Você também pode exportar um JSON.');
}
function showApp(command){
  if(!wallet)return;
  screen('appContainer');
  if($('appFrame').dataset.wallet!==wallet){
    pendingAction=command||null;appReady=false;$('appFrame').dataset.wallet=wallet;
    $('appFrame').src='/app.html?wallet='+encodeURIComponent(wallet)+(mostrarGastos?'&interface=gastos':'');
  }else if(command){if(appReady)sendFrame(command);else pendingAction=command;}
}
function row(title,detail,label,click,{selected=false,remove=false}={}){
  const element=document.createElement('div');element.className='row'+(selected?' selected':'');
  const text=document.createElement('div'),strong=document.createElement('strong'),small=document.createElement('small');
  strong.textContent=title;small.textContent=detail;text.append(strong,small);element.append(text);
  if(label){const button=document.createElement('button');button.textContent=label;if(remove)button.className='remove';
    button.onclick=()=>action(button,'accountMessage',click);element.append(button);}
  return element;
}
async function renderAccount(){
  $('accountEmail').textContent=session.user.email;
  $('avatar').textContent=session.user.email[0].toUpperCase();
  $('walletList').replaceChildren(...session.wallets.map(w=>row(w.name,w.role==='owner'?'Sua carteira pessoal':'De '+w.owner_email,w.id===wallet?'Selecionada':'Selecionar',async()=>{
    await requireSaved();wallet=w.id;sessionStorage.setItem('finace-teste:selected:'+session.user.id,wallet);resetFrame();await renderAccount();
  },{selected:w.id===wallet})));
  $('incomingInvites').replaceChildren(...session.invites.map(i=>row('Convite para '+i.name,'De '+i.sender,'Aceitar',async()=>{
    await requireSaved();const accepted=await api('/api/invites/accept',{method:'POST',body:{invite:i.id}});
    wallet=accepted.wallet;resetFrame();await refreshSession();await renderAccount();
    message('accountMessage','Convite aceito. A carteira compartilhada está selecionada.');
  })));
  const [sharing,versions]=await Promise.all([api('/api/sharing'),api('/api/versions')]);
  $('inviteForm').hidden=sharing.role!=='owner';
  $('sharingHelp').textContent=sharing.role==='owner'?'Convide outra conta para acompanhar e editar a carteira selecionada. Você pode remover o acesso depois.':'Você participa desta carteira. Somente o proprietário pode convidar ou remover pessoas.';
  $('sharingList').replaceChildren(
    ...sharing.members.map(m=>row(m.email,'Pode ver e editar','Remover',async()=>{
      await api('/api/sharing/revoke',{method:'POST',body:{member:m.id}});await renderAccount();message('accountMessage','Acesso removido no servidor. A pessoa não pode mais consultar nem alterar esta carteira.');
    },{remove:true})),
    ...sharing.invites.map(i=>row(i.email,'Convite pendente · válido por 48 h','Cancelar',async()=>{
      await api('/api/sharing/revoke',{method:'POST',body:{invite:i.id}});await renderAccount();
    },{remove:true})));
  if(!sharing.members.length&&!sharing.invites.length&&sharing.role==='owner')$('sharingList').append(row('Só você tem acesso','Nenhum convite pendente.'));
  $('versionList').replaceChildren(...versions.versions.slice(0,5).map(v=>row(
    new Date(v.created*1000).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}),
    v.reason,sharing.role==='owner'?'Restaurar':null,async()=>{
      await requireSaved();
      const modal=$('restoreDialog');modal.returnValue='';modal.showModal();
      const accepted=await new Promise(resolve=>modal.addEventListener('close',()=>resolve(modal.returnValue==='restore'),{once:true}));
      if(!accepted)return;
      const snapshot=await api('/api/app/carteiras?id=eq.'+wallet);
      await api('/api/versions/restore',{method:'POST',body:{version:v.id,revision:snapshot[0].prefs.revision}});
      clearCache('finace-teste:'+session.user.id+':'+wallet+':');resetFrame();await renderAccount();message('accountMessage','Versão restaurada. O estado anterior também foi preservado.');
    })));
  if(!versions.versions.length)$('versionList').append(row('Nenhuma alteração ainda','A primeira edição gera uma versão anterior automaticamente.'));
}
async function showAccount(){
  const pending=await checkpoint();await refreshSession();await renderAccount();screen('account');
  message('accountMessage',pending?'Há alterações locais aguardando sincronização. Volte à carteira e toque em Reconectar.':'');
}
async function requestCode(){
  const result=await api('/api/auth/request',{method:'POST',body:{email:$('email').value}});
  challenge=result.challenge;$('code').value='';
  $('demoCodeBox').hidden=!(demo()&&result.simulated===true);$('shownCode').textContent=demo()&&result.simulated===true?result.demo_code:'';
  resendUntil=Date.now()+config.resend_seconds*1000;updateResend();
  $('emailForm').hidden=true;$('codeForm').hidden=false;
  $('stepLabel').textContent='02 / CONFIRME SEU ACESSO';$('accessTitle').textContent='Um passo e pronto.';
  $('accessSubtitle').textContent=(demo()?'Código de teste para ':'Confira o código enviado para ')+$('email').value.trim().toLowerCase()+'.';
  $('code').focus();
}
$('emailForm').onsubmit=e=>{e.preventDefault();action(e.submitter,'loginMessage',requestCode);};
$('resend').onclick=()=>action($('resend'),'loginMessage',requestCode);
$('fillCode').onclick=()=>{$('code').value=$('shownCode').textContent;$('code').focus();};
$('changeEmail').onclick=()=>{loginScreen();$('email').focus();};
$('codeForm').onsubmit=e=>{e.preventDefault();action(e.submitter,'loginMessage',async()=>{
  const result=await api('/api/auth/verify',{method:'POST',body:{challenge,code:$('code').value}});
  clearCache();await refreshSession();
  offerTutorial=result.first_access===true;
  channel?.postMessage({type:'changed'});showApp();
});};
document.querySelectorAll('[data-email]').forEach(button=>button.onclick=()=>action(button,'loginMessage',async()=>{
  $('email').value=button.dataset.email;await requestCode();
}));
$('emptyAccount').onclick=()=>{
  loginScreen();$('email').value='nova-'+crypto.randomUUID().slice(0,6)+'@finace.test';$('email').focus();
  message('loginMessage','Este e-mail fictício vai criar uma carteira vazia. Você poderá importar um JSON depois de entrar.');
};
$('openDemo').onclick=()=>action($('openDemo'),'loginMessage',async()=>{
  const email='ana@finace.test';
  const result=await api('/api/auth/request',{method:'POST',body:{email}});
  await api('/api/auth/verify',{method:'POST',body:{challenge:result.challenge,code:result.demo_code}});
  clearCache();await refreshSession();channel?.postMessage({type:'changed'});showApp();
});
$('backToApp').onclick=()=>showApp();
$('openImport').onclick=()=>showApp('proto:import');
$('exportBackup').onclick=()=>showApp('proto:backup');
$('logout').onclick=()=>action($('logout'),'accountMessage',async()=>{
  await requireSaved();await api('/api/auth/logout',{method:'POST',body:{}});
  clearCache();channel?.postMessage({type:'changed'});loginScreen('Você saiu da conta. Os dados confirmados continuam no servidor local de teste.');
});
$('inviteForm').onsubmit=e=>{e.preventDefault();action(e.submitter,'accountMessage',async()=>{
  await api('/api/sharing/invite',{method:'POST',body:{email:$('inviteEmail').value}});await renderAccount();
  message('accountMessage',demo()?'Convite criado. Entre com a conta convidada para aceitar. Nenhum e-mail real foi enviado.':'Convite disponível na conta destinatária ao entrar. Este convite não envia uma mensagem de e-mail.');
});};
$('openDelete').onclick=()=>action($('openDelete'),'accountMessage',async()=>{
  await requireSaved();deleteChallenge=null;$('deleteForm').reset();message('deleteMessage');
  $('deleteVerification').hidden=true;$('deleteConfirmation').hidden=true;$('requestDeleteCode').hidden=false;$('deleteDialog').showModal();
});
$('requestDeleteCode').onclick=()=>action($('requestDeleteCode'),'deleteMessage',async()=>{
  const result=await api('/api/auth/request',{method:'POST',body:{email:session.user.email,purpose:'delete'}});
  deleteChallenge=result.challenge;$('deleteCode').value='';
  $('deleteDemoCode').textContent=demo()&&result.simulated
    ? 'Código de teste: '+result.demo_code
    : 'Digite o código enviado ao e-mail da sua conta. A confirmação vale por 5 minutos.';
  $('deleteVerification').hidden=false;$('deleteCode').focus();
});
$('verifyDeleteCode').onclick=()=>action($('verifyDeleteCode'),'deleteMessage',async()=>{
  await api('/api/auth/verify',{method:'POST',body:{challenge:deleteChallenge,code:$('deleteCode').value,purpose:'delete'}});
  $('deleteCode').value='';$('deleteDemoCode').textContent='';
  $('deleteVerification').hidden=true;$('requestDeleteCode').hidden=true;$('deleteConfirmation').hidden=false;$('deleteText').focus();
});
$('deleteForm').onsubmit=e=>{e.preventDefault();action(e.submitter,'deleteMessage',async()=>{
  await requireSaved();await api('/api/account/delete',{method:'POST',body:{confirmation:$('deleteText').value}});
  $('deleteDialog').close();clearCache();channel?.postMessage({type:'changed'});
  loginScreen(demo()?'Conta fictícia e dados associados excluídos desta prévia.':'Sua conta e os dados vinculados foram excluídos.');
});};
$('cancelDelete').onclick=()=>$('deleteDialog').close();
$('exportBeforeDelete').onclick=()=>{$('deleteDialog').close();showApp('proto:backup');};
addEventListener('message',async e=>{
  if(e.origin!==location.origin||e.source!==$('appFrame').contentWindow)return;
  if(e.data?.type==='proto:ready'){
    appReady=true;
    if(!$('appContainer').hidden){
      finishLoading();
      if(offerTutorial)openTutorial();
    }
    if(pendingAction){sendFrame(pendingAction);pendingAction=null;}
    return;
  }
  if(e.data?.type==='proto:tutorial'){openTutorial();return;}
  if(e.data?.type==='proto:checkpoint-result'){
    checkpoints.get(e.data.id)?.(!!e.data.pending);checkpoints.delete(e.data.id);return;
  }
  if(e.data?.type==='proto:account'){
    try{await showAccount();}catch(error){message('accountMessage',error.message);screen('account');}return;
  }
  if(e.data?.type==='proto:session-ended'){
    resetFrame();
    try{await refreshSession();await renderAccount();screen('account');message('accountMessage','O acesso à carteira foi encerrado ou revogado. Selecione uma carteira disponível.');}
    catch{clearCache();loginScreen('Sua sessão terminou. Entre novamente.');}
  }
});
channel?.addEventListener('message',async()=>{
  resetFrame();try{await refreshSession();await renderAccount();screen('account');}
  catch{clearCache();loginScreen('A sessão mudou em outra aba. Entre novamente.');}
});
async function verifyCurrentSession(){
  if(!session||document.hidden)return;
  try{
    const next=await api('/api/session');
    if(next.user.id!==session.user.id){resetFrame();clearCache();session=next;wallet=null;await refreshSession();await renderAccount();screen('account');}
    else if(!next.wallets.some(w=>w.id===wallet)){resetFrame();session=next;wallet=next.wallets[0]?.id;await renderAccount();screen('account');message('accountMessage','O acesso à carteira compartilhada foi removido.');}
  }catch(error){if(error.status===401){clearCache();loginScreen('Sua sessão terminou. Entre novamente.');}}
}
setInterval(()=>{if(!config.online_wallet)verifyCurrentSession();},15000);
setInterval(updateResend,1000);
document.addEventListener('visibilitychange',verifyCurrentSession);
addEventListener('pageshow',verifyCurrentSession);
(async()=>{
  beginLoading();
  try{
    config=await api('/api/config');configureAccess();await refreshSession();showApp();
  }catch(e){
    const note=e.status===401?(config.configured?'':'O login real aguarda a configuração do envio de e-mail. Nenhum código foi enviado.'):e.message;
    loginScreen(e.name==='AbortError'?'A conexão demorou para responder. Confira sua internet e tente novamente.':note);
    $('retryConnection').hidden=e.status===401;
  }
})();

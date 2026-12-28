const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.waitForFunction(()=>CARGA.temDados&&SESSAO_PORTAO);
  await pg.evaluate(()=>{
   const auth=firebase.auth;
   firebase.auth=()=>({...auth(),currentUser:__USUARIO});
   window.__originalDb=db;
   window.__consultasAcesso=[];window.__modoPerfil='incerto';
   db={...__originalDb,collection(n){
     if(n!=='usuarios')return __originalDb.collection(n);
     return {doc(id){return {get:async arg=>{
       __consultasAcesso.push([n,id,arg?.source]);
       if(__modoPerfil==='nega')throw Object.assign(Error('fixture'),{code:'permission-denied'});
       if(__modoPerfil==='atrasado')await new Promise(r=>window.__liberarPerfil=r);
       return {exists:true,data:()=>({nome:'Fictício',ativo:true,papel:'cliente'}),
         metadata:{fromCache:__modoPerfil==='incerto',hasPendingWrites:false}};
     }}}};
   }};
   SESSAO_PORTAO.estado='local';avisoAcessoLocal(SESSAO_PORTAO);
   irPara('chopeiras');novaChopeira();
  });
  await pg.fill('#c_codigo','RASCUNHO-FICTICIO');
  await pg.evaluate(()=>revalidarSessao());
  assert(await pg.locator('#agRevalidar').isVisible());
  assert(await pg.evaluate(()=>document.querySelector('#tela').inert));
  assert.equal(await pg.locator('#c_codigo').inputValue(),'RASCUNHO-FICTICIO');
  assert.equal(await pg.evaluate(()=>SESSAO_PORTAO.estado),'incerto');
  await pg.evaluate(()=>{__modoPerfil='ok';});
  await pg.click('#agRevalidarBt');
  await pg.waitForFunction(()=>SESSAO_PORTAO.estado==='confirmado');
  assert(!(await pg.locator('#authGate').isVisible()));assert.equal(await pg.locator('#c_codigo').inputValue(),'RASCUNHO-FICTICIO');
  assert(!(await pg.evaluate(()=>document.querySelector('#tela').inert)));
  await pg.evaluate(()=>{__modoPerfil='nega';window.__testeNegado=revalidarSessao();});
  await pg.evaluate(()=>__testeNegado);
  assert(await pg.locator('#agRevalidar').isVisible());
  assert.equal(await pg.evaluate(()=>EU.uid),null);
  assert.equal(await pg.locator('#tela input').count(),0);
  assert.equal(await pg.evaluate(()=>recusaAcessoNestaAba(__USUARIO.uid)),true);
  assert.deepEqual(await pg.evaluate(()=>__consultasAcesso),Array(3).fill(['usuarios','u1','server']));
  // Resposta de uma conta antiga não reabre o portão depois de trocar identidade.
  await pg.evaluate(()=>{__modoPerfil='atrasado';window.__pendentePerfil=revalidarSessao();});
  await pg.waitForFunction(()=>typeof __liberarPerfil==='function');
  await pg.evaluate(async()=>{PORTAO_SEQ++;SESSAO_PORTAO=null;__liberarPerfil();await __pendentePerfil;});
  assert(await pg.locator('#agRevalidar').isVisible());assert.equal(await pg.evaluate(()=>EU.uid),null);
  console.log('Revalidação: apenas perfil próprio de servidor, incerto bloqueia e preserva formulário; confirmado restaura, recusa encerra e resposta antiga não reabre.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});

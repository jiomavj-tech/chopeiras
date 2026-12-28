const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.addInitScript(()=>{const x=sessionStorage.getItem('__admissaoModo');if(x){sessionStorage.removeItem('__admissaoModo');window.__modoLote=x;}});
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
    const u=(email,clienteId,ativo,bloqueado=false)=>({email,clienteId,ativo,bloqueado,papel:'cliente',nome:'Fictício'});
    __LOJA.clientes={a:{nomeFantasia:'Fictício A'},b:{nomeFantasia:'Fictício B'}};
    __LOJA.usuarios={...__LOJA.usuarios,ativo:u('ativo@fixture.invalid','a',true),bloqueado:u('bloqueado@fixture.invalid','a',false,true),
      divergente:u('divergente@fixture.invalid','a',false),pendente:u('pendente@fixture.invalid',null,false)};
    __LOJA.convites={'ativo@fixture.invalid':{clienteId:'b'},'bloqueado@fixture.invalid':{clienteId:'b'},'divergente@fixture.invalid':{clienteId:'b'},
      'pendente@fixture.invalid':{clienteId:'a'},'novo@fixture.invalid':{clienteId:'b'},'perda@fixture.invalid':{clienteId:'a'},
      'falha@fixture.invalid':{clienteId:'a'}};
    __salvarLoja();
  });
  const convites=await pg.evaluate(()=>JSON.stringify(__LOJA.convites));
  async function entrar(id,email,modo){
    await pg.evaluate(({id,email,modo})=>{if(modo)sessionStorage.setItem('__admissaoModo',modo);__trocarUsuario({uid:id,email:email||id+'@fixture.invalid',displayName:'Fictício',photoURL:''});},{id,email,modo});
    await pg.reload();
    await pg.waitForFunction(()=>document.querySelector('#authGate').style.display==='none'||getComputedStyle(document.querySelector('#agPendente')).display!=='none'||getComputedStyle(document.querySelector('#agFalha')).display!=='none');
  }
  await entrar('ativo');assert.equal(await pg.evaluate(()=>EU.clienteId),'a');assert.equal(await pg.evaluate(()=>__LOJA.usuarios.ativo.clienteId),'a');
  await entrar('bloqueado');assert(await pg.locator('#agPendente').isVisible());assert((await pg.locator('#agPendenteMsg').innerText()).includes('bloqueado'));assert.equal(await pg.evaluate(()=>__LOJA.usuarios.bloqueado.ativo),false);
  await entrar('divergente');assert(await pg.locator('#agPendente').isVisible());assert.equal(await pg.evaluate(()=>__LOJA.usuarios.divergente.clienteId),'a');
  await entrar('pendente');assert.equal(await pg.evaluate(()=>EU.clienteId),'a');assert.equal(await pg.evaluate(()=>__LOJA.usuarios.pendente.ativo),true);
  await entrar('novo','NOVO@fixture.invalid');assert.equal(await pg.evaluate(()=>EU.clienteId),'b');assert.equal(await pg.evaluate(()=>__LOJA.usuarios.novo.email),'novo@fixture.invalid');
  await entrar('semconvite');assert(await pg.locator('#agPendente').isVisible());assert.equal(await pg.evaluate(()=>__LOJA.usuarios.semconvite.ativo),false);
  await entrar('falha',null,'rejeitar');assert(await pg.locator('#agFalha').isVisible());assert.equal(await pg.evaluate(()=>__LOJA.usuarios.falha),undefined);
  await entrar('perda',null,'resposta-perdida');assert.equal(await pg.evaluate(()=>EU.clienteId),'a');assert.equal(await pg.evaluate(()=>__LOJA.usuarios.perda.ativo),true);
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.convites)),convites);
  // Falha de rede e cache: conta ativa já confirmada pode continuar,
  // mas um perfil pendente ou uma escrita local não confirmada não libera.
  await pg.evaluate(()=>{
    window.__dbPortao=db;
    window.__portaoCache=(id,pendente=false,erro='unavailable')=>{
      const real=__dbPortao;db={...real,collection(n){const c=real.collection(n);return {...c,doc(k){
        const ref=c.doc(k);if(n!=='usuarios')return ref;
        return {...ref,get:async opt=>{
          if(opt?.source==='server')throw Object.assign(new Error('rede fictícia'),{code:erro});
          const s=await ref.get();return {...s,metadata:{fromCache:true,hasPendingWrites:pendente}};
        }};
      }};}};
      document.querySelector('#authGate').style.display='flex';agMostrar('agLoading');limparCarga();
      return portao({uid:id,email:id+'@fixture.invalid',displayName:'Fictício'},++PORTAO_SEQ);
    };
  });
  await pg.evaluate(()=>__portaoCache('ativo'));assert.equal(await pg.evaluate(()=>EU.clienteId),'a');assert(!(await pg.locator('#authGate').isVisible()));
  await pg.evaluate(()=>__portaoCache('ativo',true));assert(await pg.locator('#agFalha').isVisible());
  await pg.evaluate(()=>__portaoCache('divergente'));assert(await pg.locator('#agFalha').isVisible());
  await pg.evaluate(()=>__portaoCache('ativo',false,'permission-denied'));assert(await pg.locator('#agFalha').isVisible());
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.convites)),convites);
  console.log('Admissão: conta ativa preservada, bloqueio, vínculo pendente divergente, convite próprio, sem convite, falha e ACK perdido, cache confirmado/pendente, sem consumo.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});

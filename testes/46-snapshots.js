const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
   __LOJA.clientes={c1:{nomeFantasia:'Empresa A',id:'c2'},c2:{nomeFantasia:'Empresa B'}};
   __LOJA.chopeiras={h1:{codigo:'A',clienteId:'c1',id:'h2'},h2:{codigo:'B',clienteId:'c2'}};
   __LOJA.ordens={o1:{numero:'OS-A',clienteId:'c1',chopeiraId:'h1',status:'aberto',id:'o2'},o2:{numero:'OS-B',clienteId:'c2',chopeiraId:'h2',status:'aberto'}};
   __LOJA.usuarios.uFalso={email:'ficticio@example.test',uid:'u1',ativo:false,clienteId:'c1'};
   __LOJA.pecas={p1:{descricao:'PEÇA A',id:'p2'},p2:{descricao:'PEÇA B'}};
   __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.waitForFunction(()=>CARGA.temDados&&CHOPEIRAS.some(x=>x.codigo==='A'));
  assert.deepEqual(await pg.evaluate(()=>[CLIENTES.find(x=>x.nomeFantasia==='Empresa A').id,CHOPEIRAS.find(x=>x.codigo==='A').id,ORDENS.find(x=>x.numero==='OS-A').id,PECAS.find(x=>x.descricao==='PEÇA A').id]),['c1','h1','o1','p1']);
  await pg.evaluate(()=>{window.__original=db;VISTA='acessos';});
  // Same-view concurrent loads: old response cannot overwrite a newer one.
  await pg.evaluate(()=>{
   let chamadas=0;
   db={...__original,collection(n){const c=__original.collection(n);if(n!=='usuarios')return c;
    return {...c,orderBy(...a){const q=c.orderBy(...a);return {...q,get:async()=>{
      const d=await q.get();
      if(++chamadas===1){await new Promise(r=>window.__soltarAcesso=r);return {...d,docs:[],metadata:{fromCache:true}};}
      return {...d,metadata:{fromCache:false,hasPendingWrites:true}};
    }};}};
   }};
   window.__acessoVelho=telaAcessos();
  });
  await pg.waitForFunction(()=>typeof __soltarAcesso==='function');
  await pg.evaluate(()=>telaAcessos());
  assert((await pg.locator('#tela').innerText()).includes('fila e vínculos não confirmados'));
  assert(await pg.locator('#vinc_uFalso').isDisabled());
  assert.equal(await pg.evaluate(()=>USUARIOS.find(x=>x.email==='ficticio@example.test').uid),'uFalso');
  await pg.evaluate(async()=>{__soltarAcesso();await __acessoVelho;});
  assert(await pg.locator('#vinc_uFalso').isDisabled());
  // A snapshot in cache may be mixed: app still narrows company and uses real document IDs.
  await pg.evaluate(async()=>{
   const original=__original;
   function marca(q){return {...q,get:async()=>({...await q.get(),metadata:{fromCache:false,hasPendingWrites:true}})};}
   db={...original,collection(n){const c=original.collection(n);return {...marca(c),doc:id=>marca(c.doc(id)),where:()=>marca(c),orderBy:(...a)=>marca(c.orderBy(...a))};}};
   EU={...EU,uid:'cliente-ficticio',admin:false,clienteId:'c1'};await iniciar();
  });
  assert.equal(await pg.evaluate(()=>CARGA.estado),'pendente');
  assert((await pg.locator('#faixaCarga').innerText()).includes('sem confirmação'));
  assert.deepEqual(await pg.evaluate(()=>[CHOPEIRAS.map(x=>x.id),ORDENS.map(x=>x.id),CLIENTES.map(x=>x.id),PECAS.length]),[['h1'],['o1'],['c1'],0]);
  // Promise from an earlier visit to account A must not erase a new write after returning.
  await pg.evaluate(()=>{
   ativarSincroniaUsuario('conta-A');
   seguirSincronia(new Promise(r=>window.__ackAntigo=r));
   ativarSincroniaUsuario('conta-B');
   seguirSincronia(new Promise(r=>window.__ackB=r));
   ativarSincroniaUsuario('conta-A');
   seguirSincronia(new Promise(r=>window.__ackNovo=r));
  });
  assert.equal(await pg.evaluate(()=>SINCRONIA.pendentes),2);
  await pg.evaluate(()=>__ackAntigo());await pg.waitForFunction(()=>SINCRONIA.pendentes===1);
  assert.equal(await pg.evaluate(()=>JSON.parse(sessionStorage.getItem('chopeiras.sincronia.conta-A')).pendentes),1);
  await pg.evaluate(()=>__ackB());assert.equal(await pg.evaluate(()=>SINCRONIA.pendentes),1);
  await pg.evaluate(()=>__ackNovo());await pg.waitForFunction(()=>SINCRONIA.pendentes===0);
  console.log('Snapshots: identidade documental, escopo de empresa, cache pendente, resposta obsoleta de acesso e ACK entre contas comprovados.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});

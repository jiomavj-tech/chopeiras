const assert=require('node:assert/strict');
const fs=require('fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  pg.on('dialog',d=>d.accept());
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
   __LOJA.clientes={c1:{nomeFantasia:'Empresa fictícia'}};
   __LOJA.chopeiras={h1:{codigo:'FIC-01',clienteId:'c1',marca:'Teste',fotoId:'f1',fotos:['f1'],componentes:[{tipo:'Compressor',serie:'SYN'}],fichaOriginal:{itens:[]},trocas:[{tipo:'Compressor'}]}};
   __LOJA.fotos={f1:{clienteId:'c1',dataUrl:'data:image/jpeg;base64,fixture'}};
   __LOJA.ordens={o1:{numero:'OS-FICTICIA',clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'FIC-01',status:'aberto',historico:[]}};
   __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{irPara('chopeiras');editarChopeira('h1');});
  await pg.click('button:has-text("Desativar equipamento")');
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('chamado em aberto'));
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.desativada),undefined);
  // A própria UI antiga já não apaga mesmo se chamada diretamente.
  await pg.evaluate(()=>apagarChopeira());
  assert(await pg.evaluate(()=>!!__LOJA.chopeiras.h1));
  await pg.evaluate(()=>{__LOJA.ordens.o1.status='entregue';__salvarLoja();});
  const base=await pg.evaluate(()=>JSON.stringify({h:__LOJA.chopeiras.h1,f:__LOJA.fotos,o:__LOJA.ordens}));
  await pg.evaluate(()=>__modoLote='rejeitar');
  await pg.click('button:has-text("Desativar equipamento")');
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('falha sintética'));
  assert.equal(await pg.evaluate(()=>JSON.stringify({h:__LOJA.chopeiras.h1,f:__LOJA.fotos,o:__LOJA.ordens})),base);
  await pg.evaluate(()=>__modoLote='resposta-perdida');
  await pg.click('button:has-text("Desativar equipamento")');
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('sem confirmação'));
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.desativada),true);
  assert.equal(await pg.evaluate(()=>{const h={...__LOJA.chopeiras.h1};delete h.desativada;delete h.historicoUso;return JSON.stringify({h,f:__LOJA.fotos,o:__LOJA.ordens});}),base);
  await pg.reload();await pg.waitForSelector('#nav button');await pg.evaluate(()=>irPara('chopeiras'));
  await pg.click('button:has-text("Conferir edição anterior")');
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('confirmada'));
  await pg.selectOption('#filtroFichas','desativadas');
  assert((await pg.textContent('#listaChopeiras')).includes('FIC-01'));
  await pg.evaluate(()=>{irPara('chamados');novoChamado();trocarEmpresaChamado('c1');});
  await pg.fill('#ch_busca','FIC-01');assert((await pg.textContent('#ch_achou')).includes('desativado'));
  await pg.fill('#ch_problema','Teste');await pg.click('#btEnviar');
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.ordens).length),1);
  await pg.evaluate(()=>{irPara('chopeiras');editarChopeira('h1');});
  await pg.click('button:has-text("Reativar equipamento")');
  await pg.waitForFunction(()=>__LOJA.chopeiras.h1.desativada===false);
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.historicoUso.length),2);
  assert.equal(await pg.evaluate(()=>{const h={...__LOJA.chopeiras.h1};delete h.desativada;delete h.historicoUso;return JSON.stringify({h,f:__LOJA.fotos,o:__LOJA.ordens});}),base);
  assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('Desativação: OS ativa bloqueia, falha preserva tudo, ACK perdido recuperável, etiqueta não gera provisória, reativação conserva histórico.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});

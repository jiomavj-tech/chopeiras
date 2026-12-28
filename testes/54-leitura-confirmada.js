const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:320,height:800}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  const local=new URL(process.env.URL_TESTE).origin;
  await pg.route('**/*',r=>r.request().url().startsWith(local)&&!r.request().url().includes('/sw.js')?r.continue():r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');await pg.waitForFunction(()=>CARGA.temDados);
  await pg.evaluate(()=>{
    __LOJA.clientes={c1:{nomeFantasia:'Empresa fictícia'}};
    __LOJA.chopeiras={h1:{codigo:'0069',clienteId:'c1'}};
    __LOJA.ordens={os:{numero:'OS-AVISO',clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'0069',status:'aberto',historico:[],servicos:[],agenda:{},naoLidoAdmin:true,naoLidoCliente:false,atualizadoEm:{__ts:1000}}};
    __salvarLoja();
  });
  await pg.reload();await pg.waitForFunction(()=>CARGA.temDados&&ORDENS.some(o=>o.id==='os'));
  await pg.evaluate(async()=>{
    irPara('chamados');
    // Another operator publishes an update while this tab still displays the old version.
    __LOJA.ordens.os.historico.push({status:'aberto',nota:'NOVA-ATUALIZACAO-FICTICIA'});
    __LOJA.ordens.os.atualizadoEm={__ts:2000};
    await abrirOrdem('os');
  });
  const flags=await pg.evaluate(()=>({servidor:__LOJA.ordens.os.naoLidoAdmin,local:ORDENS.find(o=>o.id==='os').naoLidoAdmin,historico:__LOJA.ordens.os.historico.length}));
  console.log('AVISO COM VERSAO DIVERGENTE',JSON.stringify(flags));
  assert.equal(flags.servidor,true,'A nova atualização não foi vista e não deve ter aviso limpo');
  assert.equal(flags.local,true);assert.equal(flags.historico,1);
  assert((await pg.locator('#avisoLeituraOS').innerText()).includes('A OS mudou'));
  const estado=()=>pg.evaluate(()=>[__LOJA.ordens.os.naoLidoAdmin,ORDENS.find(o=>o.id==='os').naoLidoAdmin,__LOJA.ordens.os.naoLidoCliente]);
  await pg.evaluate(async()=>{await recarregar();irPara('chamados');await abrirOrdem('os');});
  assert.deepEqual(await estado(),[false,false,false]);
  assert.equal(await pg.locator('#avisoLeituraOS').isVisible(),false);
  // Carimbo diferente no mesmo segundo e nenhuma alteração dos outros campos.
  await pg.evaluate(async()=>{__LOJA.ordens.os.naoLidoAdmin=true;await recarregar();irPara('chamados');__LOJA.ordens.os.atualizadoEm={__ts:2500};await abrirOrdem('os');});
  assert.deepEqual(await estado(),[true,true,false]);
  // A transação deve reler, não confiar na consulta inicial.
  await pg.evaluate(async()=>{await recarregar();irPara('chamados');window.__antesTransacao=()=>{__LOJA.ordens.os.historico.push({status:'aberto',nota:'OUTRA-NOVIDADE'});};await abrirOrdem('os');});
  assert.deepEqual(await estado(),[true,true,false]);
  // Falhas e ACK perdido: nunca pintar como lido sem confirmação.
  await pg.evaluate(async()=>{await recarregar();irPara('chamados');window.__modoLote='rejeitar';await abrirOrdem('os');});
  assert.deepEqual(await estado(),[true,true,false]);assert((await pg.locator('#avisoLeituraOS').innerText()).includes('sem confirmação'));
  await pg.evaluate(async()=>{irPara('chamados');window.__modoLote='resposta-perdida';await abrirOrdem('os');});
  assert.deepEqual(await estado(),[false,true,false]);assert((await pg.locator('#avisoLeituraOS').innerText()).includes('sem confirmação'));
  await pg.evaluate(async()=>{__LOJA.ordens.os.naoLidoAdmin=true;await recarregar();irPara('chamados');});
  await pg.context().setOffline(true);await pg.evaluate(()=>abrirOrdem('os'));
  assert.deepEqual(await estado(),[true,true,false]);assert((await pg.locator('#avisoLeituraOS').innerText()).includes('nesta conexão'));
  await pg.context().setOffline(false);
  // Mudar de conta durante espera impede o write e impede feedback atrasado.
  await pg.evaluate(()=>{irPara('chamados');window.__antesTransacao=()=>new Promise(r=>window.__soltarLeitura=r);window.__envioLeitura=abrirOrdem('os');});
  await pg.waitForFunction(()=>typeof window.__soltarLeitura==='function');
  await pg.evaluate(async()=>{EU={...EU,uid:'cliente-ficticio',admin:false,clienteId:'c1'};irPara('chamados');__soltarLeitura();await __envioLeitura;});
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.os.naoLidoAdmin),true);
  // Cliente pode baixar somente sua própria flag e somente versão atual.
  await pg.evaluate(async()=>{__LOJA.ordens.os.naoLidoCliente=true;await recarregar();irPara('chamados');await abrirOrdem('os');});
  assert.deepEqual(await estado(),[true,true,false]);
  assert.equal(await pg.evaluate(()=>ORDENS.find(o=>o.id==='os').naoLidoCliente),false);
  for(const w of [320,390]){await pg.setViewportSize({width:w,height:800});assert(await pg.evaluate(w=>document.documentElement.scrollWidth<=w,w));}
  console.log('Leitura: revisão exata, concorrência, carimbo subsegundo, falha/ACK perdido, offline, troca conta, flags independentes e mobile.');

 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});

const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(png=>{
    __LOJA.clientes={c1:{nomeFantasia:'Empresa fictícia'}};
    __LOJA.chopeiras={h1:{codigo:'EXISTE',clienteId:'c1'}};
    __LOJA.fotos={antiga:{clienteId:'c1',dataUrl:png}};
    __LOJA.usuarios={u2:{nome:'Pessoa A',email:'teste@example.test',papel:'cliente',ativo:true,clienteId:'c1'}};
    __salvarLoja();
  },png);
  await pg.reload();await pg.waitForSelector('#nav button');
  const count=()=>pg.evaluate(()=>[Object.keys(__LOJA.chopeiras||{}).length,Object.keys(__LOJA.ordens||{}).length,Object.keys(__LOJA.fotos||{}).length]);
  async function abrir(codigo){
    await pg.evaluate(()=>{irPara('chamados');novoChamado();});
    await pg.locator('#ch_busca').fill(codigo);await pg.locator('#ch_problema').fill('Descrição fictícia privada');
    await pg.evaluate(png=>{editando.fotos=[{grande:png,thumb:png}];editando.thumb=png;desenharFotosChamado();},png);
  }
  await abrir('NOVA');await pg.evaluate(()=>{window.__modoLote='rejeitar';});
  await pg.locator('#btEnviar').click();await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('falha sintética'));
  assert.deepEqual(await count(),[1,0,1]);assert.equal(await pg.evaluate(()=>lerEnvioChamado()),null);
  // Enquanto lote não confirmou, não há registro nem sucesso e não se repete.
  await pg.evaluate(()=>{window.__modoLote='aguardar';});
  await pg.locator('#btEnviar').click();
  await pg.waitForFunction(()=>typeof window.__liberarLote==='function');
  assert.deepEqual(await count(),[1,0,1]);assert(await pg.locator('#btEnviar').isDisabled());
  assert.equal(await pg.evaluate(()=>SINCRONIA.pendentes),1);
  assert(!(await pg.evaluate(()=>JSON.stringify(lerEnvioChamado()))).includes('Descrição fictícia privada'));
  await pg.evaluate(()=>{__liberarLote();});
  await pg.waitForFunction(()=>Object.keys(__LOJA.ordens||{}).length===1);
  await pg.waitForFunction(()=>lerEnvioChamado()===null);
  assert.deepEqual(await count(),[2,1,2]);
  assert(await pg.evaluate(()=>{const o=Object.values(__LOJA.ordens)[0];return __LOJA.fotos[o.fotos[0]] && __LOJA.chopeiras[o.chopeiraId].codigo==='NOVA';}));
  // Resposta perdida depois de gravação: nenhuma repetição automática, inclusive recarga.
  await abrir('EXISTE');await pg.evaluate(()=>{window.__modoLote='resposta-perdida';});
  await pg.locator('#btEnviar').click();await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('resposta sintética perdida'));
  assert.deepEqual(await count(),[2,2,3]);
  const recibo=await pg.evaluate(()=>lerEnvioChamado());assert(recibo?.id);
  await pg.locator('#btEnviar').click();assert.deepEqual(await count(),[2,2,3]);
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{irPara('chamados');novoChamado();});
  assert((await pg.locator('#ch_envio').innerText()).includes(recibo.numero));
  await pg.locator('button:has-text("Conferir envio anterior")').click();
  await pg.waitForFunction(()=>lerEnvioChamado()===null);
  assert.deepEqual(await count(),[2,2,3]);
  // Contas diferentes não recebem o recibo da outra.
  await pg.evaluate(()=>{guardarEnvioChamado(chaveEnvioChamado(),{id:'pendente',numero:'OS-PENDENTE',clienteId:'c1'});__trocarUsuario({uid:'u2',email:'teste@example.test',displayName:'Pessoa A',photoURL:''});});
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>novoChamado());assert.equal(await pg.evaluate(()=>lerEnvioChamado()),null);
  assert.equal(await pg.locator('#ch_envio').innerText(),'');
  // Cliente cria provisória, foto e ordem num lote, sem apagar fotos anteriores.
  await pg.locator('#ch_busca').fill('C-TESTE');await pg.locator('#ch_problema').fill('Teste cliente');
  await pg.evaluate(png=>{editando.fotos=[{grande:png,thumb:png}];editando.thumb=png;},png);
  await pg.locator('#btEnviar').click();await pg.waitForFunction(()=>Object.keys(__LOJA.ordens||{}).length===3);
  assert.deepEqual(await count(),[3,3,4]);
  assert(await pg.evaluate(()=>__LOJA.fotos.antiga.dataUrl===Object.values(__LOJA.fotos)[0].dataUrl));
  console.log('Lote OS: rejeição sem órfãos, confirmação retardada, recibo de resposta perdida/recarga, não repetição, conta e cliente aprovados.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});

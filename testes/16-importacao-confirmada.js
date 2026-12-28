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
    __LOJA.chopeiras={h1:{codigo:'TESTE',clienteId:'c1',fotoId:'antiga',fotos:['antiga']}};
    __LOJA.fotos={antiga:{clienteId:'c1',dataUrl:png}};
    __LOJA.pecas={p1:{descricao:'Peça fictícia A',precoVenda:1,observacoes:'manter'},p2:{descricao:'Peça fictícia B',precoVenda:2,observacoes:'manter'}};
    __salvarLoja();
  },png);
  await pg.reload();await pg.waitForSelector('#nav button');
  const entrada=JSON.stringify({equipamentos:[{codigo:'TESTE',fotos:[png]}],pecas:[{descricao:'Peça fictícia A',precoVenda:3},{descricao:'Peça fictícia B',precoVenda:4}]});
  async function abrir(){
    await pg.evaluate(()=>{irPara('chopeiras');importarEquipamentos();});
    await pg.locator('#imp_texto').fill(entrada);
    await pg.getByRole('button',{name:'Conferir',exact:true}).click();
    await pg.waitForFunction(()=>!!editando.dados.lido&&!editando.dados.validando);
  }
  await abrir();
  // Primeira etapa confirmada, segunda gravada mas resposta perdida, terceira não iniciada.
  await pg.evaluate(()=>{window.__lotesTeste=[null,'resposta-perdida'];});
  await pg.locator('#btImportarEq').click();
  await pg.waitForFunction(()=>document.querySelector('#imp_resultado').textContent.includes('Importação interrompida'));
  const estado=await pg.evaluate(()=>({fotos:Object.keys(__LOJA.fotos).length,maquina:__LOJA.chopeiras.h1,a:__LOJA.pecas.p1,b:__LOJA.pecas.p2,diario:lerDiarioImportacao()}));
  assert.equal(estado.fotos,2);assert.equal(estado.maquina.fotos.length,2);assert.equal(estado.maquina.fotoId,'antiga');
  assert.equal(estado.a.precoVenda,3);assert.equal(estado.b.precoVenda,2);
  assert(estado.diario.pendenteHash);
  const raw=JSON.stringify(estado.diario);
  assert(!raw.includes('Peça fictícia'));assert(!raw.includes(png));assert(!raw.includes('manter'));
  // Recarregar e reabrir exige verificar recibo antes de conferir o arquivo.
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{irPara('chopeiras');importarEquipamentos();});
  await pg.locator('#imp_texto').fill(entrada);
  await pg.getByRole('button',{name:'Conferir',exact:true}).click();
  assert.equal(await pg.locator('#btImportarEq').count(),0);
  await pg.locator('button:has-text("Conferir operação anterior")').first().click();
  await pg.waitForFunction(()=>!lerDiarioImportacao().pendenteHash && !editando.dados.gravando);
  await pg.getByRole('button',{name:'Conferir',exact:true}).click();
  await pg.waitForFunction(()=>!!editando.dados.lido&&!editando.dados.validando);
  assert.equal(await pg.evaluate(()=>editando.dados.lido.confirmados),2);
  assert.equal(await pg.evaluate(()=>editando.dados.lido.equipamentos.length),0);
  assert.equal(await pg.evaluate(()=>editando.dados.lido.pecas.length),1);
  await pg.locator('#btImportarEq').click();await pg.waitForFunction(()=>__LOJA.pecas.p2.precoVenda===4);
  await pg.waitForFunction(()=>!lerDiarioImportacao().pendenteHash);
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.fotos).length),2);
  assert.equal(await pg.evaluate(()=>__LOJA.pecas.p1.observacoes),'manter');
  assert.equal(await pg.evaluate(()=>__LOJA.pecas.p2.observacoes),'manter');
  // Arquivo idêntico integralmente confirmado não reaplica fotos/preços.
  await abrir();
  assert.equal(await pg.evaluate(()=>editando.dados.lido.confirmados),3);
  assert.equal(await pg.locator('#btImportarEq').count(),0);
  console.log('Importação: foto atômica, preço transacional, perda de resposta, diário mínimo, recarga e retomada sem repetição aprovados.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});

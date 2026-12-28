const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const png=s=>'data:image/png;base64,'+s;
const a=png('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==');
const b=png('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNg+M/wHwAEAQH/cetH5QAAAABJRU5ErkJggg==');
const c=png('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYPj/HwADAgH/5ncLrgAAAABJRU5ErkJggg==');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await browser.newPage({viewport:{width:390,height:844}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(({a})=>{
    __LOJA.clientes={c1:{nomeFantasia:'Empresa fictícia'},c2:{nomeFantasia:'Outra empresa fictícia'}};
    __LOJA.chopeiras={h1:{codigo:'TESTE',clienteId:'c1',fotoId:'antiga',fotos:['orfã'],thumb:a,marca:'Original'}};
    __LOJA.fotos={antiga:{clienteId:'c1',dataUrl:a}};__salvarLoja();
  },{a});
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{irPara('chopeiras');editarChopeira('h1');});
  assert(await pg.locator('#c_cliente').isDisabled(),'não transferir empresa silenciosamente');
  // Outra foto apareceu antes da gravação; a anterior, a capa e a referência órfã permanecem.
  await pg.evaluate(({b,c})=>{
    __LOJA.fotos.concorrente={clienteId:'c1',dataUrl:b};__LOJA.chopeiras.h1.fotos.push('concorrente');__salvarLoja();
    editando.novaFoto=c;editando.novaThumb=c;window.__modoLote='aguardar';
  },{b,c});
  await pg.locator('#c_obs').fill('Observação fictícia privada');
  await pg.locator('#btSalvarCho').click();
  await pg.waitForFunction(()=>typeof window.__liberarLote==='function');
  assert(await pg.locator('#btSalvarCho').isDisabled());
  assert.equal(await pg.evaluate(()=>SINCRONIA.pendentes),1);
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.fotos).length),2);
  const recibo=await pg.evaluate(()=>lerEnvioFicha());assert(recibo?.id==='h1');
  assert(!JSON.stringify(recibo).includes('Observação fictícia privada'));
  assert(!JSON.stringify(recibo).includes(c));
  await pg.evaluate(()=>__liberarLote());
  await pg.waitForFunction(()=>lerEnvioFicha()===null && Object.keys(__LOJA.fotos).length===3);
  const salvo=await pg.evaluate(()=>__LOJA.chopeiras.h1);
  assert.equal(salvo.fotoId,'antiga');assert.equal(salvo.thumb,a);
  assert.deepEqual(salvo.fotos.slice(0,3),['antiga','orfã','concorrente']);
  assert.equal(await pg.evaluate(id=>__LOJA.fotos[id].dataUrl,salvo.fotos[3]),c);
  // Alteração técnica concorrente bloqueia gravação de uma ficha antiga.
  await pg.evaluate(()=>editarChopeira('h1'));
  await pg.locator('#c_marca').fill('Tentativa');
  await pg.evaluate(()=>{__LOJA.chopeiras.h1.marca='Conferência concorrente';__salvarLoja();});
  await pg.locator('#btSalvarCho').click();
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('mudou desde'));
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.marca),'Conferência concorrente');
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.fotos).length),3);
  // Nova ficha + foto, resposta perdida depois do lote. Não repetir após recarga.
  await pg.evaluate(()=>novaChopeira());
  await pg.locator('#c_codigo').fill('NOVA');await pg.locator('#c_cliente').selectOption('c1');
  await pg.evaluate(a=>{editando.novaFoto=a;editando.novaThumb=a;window.__modoLote='resposta-perdida';},a);
  await pg.locator('#btSalvarCho').click();
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('resposta sintética perdida'));
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.chopeiras).length),2);
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.fotos).length),4);
  await pg.locator('#btSalvarCho').click();
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.chopeiras).length),2);
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>irPara('chopeiras'));
  await pg.locator('button:has-text("Conferir edição anterior")').click();
  await pg.waitForFunction(()=>lerEnvioFicha()===null);
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.chopeiras).length),2);
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.fotos).length),4);
  console.log('Ficha: transação atrasada, galeria concorrente, recibo mínimo, edição obsoleta, lote novo e recuperação sem foto duplicada aprovados.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});

const assert=require('node:assert/strict');
const fs=require('fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  let dialogs=0,descartar=false;
  pg.on('dialog',d=>{dialogs++;return descartar?d.accept():d.dismiss();});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
    __LOJA.clientes={c1:{nomeFantasia:'Empresa fictícia'}};
    __LOJA.pecas={p1:{codigo:'FIC',descricao:'Peça fictícia',unidade:'un',precoVenda:10}};
    __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{irPara('pecas');novaPeca();});
  await pg.click('#nav_clientes');assert.equal(dialogs,0);
  await pg.evaluate(()=>novoCliente());
  await pg.fill('#f_endereco','RASCUNHO-SINTETICO-NAO-PERSISTIR');
  await pg.waitForSelector('#faixaRascunho:not([hidden])');
  await pg.click('#nav_chopeiras');assert.equal(dialogs,1);
  assert.equal(await pg.locator('#f_endereco').inputValue(),'RASCUNHO-SINTETICO-NAO-PERSISTIR');
  assert(await pg.evaluate(()=>!JSON.stringify({...sessionStorage,...localStorage}).includes('RASCUNHO-SINTETICO-NAO-PERSISTIR')));
  await pg.evaluate(()=>atualizar());
  assert.equal(await pg.locator('#f_endereco').inputValue(),'RASCUNHO-SINTETICO-NAO-PERSISTIR');
  await pg.evaluate(()=>window.__tokenRascunho=1);
  await pg.click('a:has-text("procurar atualização")');
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Atualização adiada'));
  assert.equal(dialogs,2);assert.equal(await pg.evaluate(()=>window.__tokenRascunho),1);
  assert.equal(await pg.locator('#f_endereco').inputValue(),'RASCUNHO-SINTETICO-NAO-PERSISTIR');
  descartar=true;await pg.click('#nav_pecas');assert.equal(dialogs,3);
  await pg.evaluate(()=>editarPeca('p1'));
  assert.equal(await pg.locator('#p_preco').inputValue(),'10');
  descartar=false;
  await pg.fill('#p_preco','11');await pg.waitForSelector('#faixaRascunho:not([hidden])');
  await pg.fill('#p_preco','10');await pg.waitForSelector('#faixaRascunho[hidden]',{state:'attached'});
  await pg.click('#nav_clientes');assert.equal(dialogs,3);
  await pg.evaluate(()=>{irPara('pecas');editarPeca('p1');});
  await pg.fill('#p_preco','12');await pg.click('#btPeca');
  await pg.waitForFunction(()=>__LOJA.pecas.p1.precoVenda===12&&document.querySelector('#toast').textContent.includes('confirmada'));
  assert(await pg.locator('#faixaRascunho').getAttribute('hidden')!==null);
  await pg.click('#nav_clientes');assert.equal(dialogs,3);
  assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('Rascunho em memória: formulário vazio, cancelamento de navegação/PWA, atualização sem repintar, descarte explícito, retorno ao valor original e commit.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});

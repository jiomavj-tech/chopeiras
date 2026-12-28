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
    __LOJA.clientes={c1:{nomeFantasia:'Empresa fictícia'}};
    __LOJA.chopeiras={h1:{codigo:'TESTE',clienteId:'c1'}};
    __LOJA.pecas={p1:{descricao:'Catálogo sem valor',precoVenda:0}};
    __LOJA.ordens={o1:{numero:'OS-TESTE',clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'TESTE',status:'aberto',problemaRelatado:'Teste',historico:[],agenda:{}}};
    __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{irPara('pecas');novaPeca();});
  await pg.locator('#p_desc').fill('Teste novo');
  await pg.locator('#p_preco').fill('abc10');await pg.locator('#btPeca').click();
  assert.equal(await pg.evaluate(()=>Object.keys(__LOJA.pecas).length),1);
  await pg.locator('#p_preco').fill('0');await pg.locator('#btPeca').click();
  await pg.waitForFunction(()=>Object.keys(__LOJA.pecas).length===2);
  await pg.evaluate(()=>irPara('chamados'));
  await pg.locator('.reg').first().locator('button:has-text("Abrir")').click();
  await pg.locator('button:has-text("Montar o orçamento")').click();
  await pg.selectOption('select[onchange^="itemDoCatalogo"]','p1');
  const item=pg.locator('.itemOrc').first().locator('input');
  assert.equal(await item.nth(2).inputValue(),'');
  await pg.locator('#btEnviarOrc').click();assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.orcamento),undefined);
  await item.nth(2).fill('1.234,56');await pg.evaluate(()=>verOrdem());
  assert.equal(await item.nth(2).inputValue(),'1.234,56');
  await item.nth(1).fill('-1');await item.nth(2).fill('0');
  assert((await pg.locator('#somaViva').innerText()).includes('Conferir'));
  await pg.locator('#btEnviarOrc').click();assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.orcamento),undefined);
  await item.nth(1).fill('1');assert((await pg.locator('#somaViva').innerText()).includes('0,00'));
  await pg.locator('#btEnviarOrc').click();await pg.waitForFunction(()=>__LOJA.ordens.o1.orcamento?.total===0);
  await pg.waitForSelector('button:has-text("Editar orçamento")');
  await pg.locator('button:has-text("Editar orçamento")').click();
  await pg.locator('.itemOrc').first().locator('input').nth(2).fill('8');
  // Aprovação em outro dispositivo enquanto o editor está aberto.
  await pg.evaluate(()=>{__LOJA.ordens.o1.status='orcamento_aprovado';__LOJA.ordens.o1.decisaoCliente={valor:'aprovado'};__salvarLoja();});
  await pg.locator('#btEnviarOrc').click();
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('mudou'));
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.orcamento.total),0);
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>irPara('chamados'));
  await pg.locator('.reg').first().locator('button:has-text("Abrir")').click();
  assert.equal(await pg.locator('button:has-text("Editar orçamento")').count(),0);
  assert((await pg.locator('#tela').innerText()).includes('Orçamento aprovado, preservado'));
  console.log('Orçamento: valor inválido/ausente, zero explícito, quantidade negativa e aprovação concorrente protegidos.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
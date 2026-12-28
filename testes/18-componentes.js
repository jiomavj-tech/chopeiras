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
   const a={tipo:'Capacitor permanente',marca:'A',modelo:'Fictício A',serie:'001',spec:'',obs:'',extra:'preservar'};
   const b={tipo:'Capacitor permanente',marca:'B',modelo:'Fictício B',serie:'002',spec:'',obs:''};
   __LOJA.clientes={c1:{nomeFantasia:'Empresa A'},c2:{nomeFantasia:'Empresa B'}};
   __LOJA.chopeiras={h1:{codigo:'TESTE',clienteId:'c1',componentes:[a,b],
     fichaOriginal:{quando:'2026-01-01',quem:'Registro antigo',itens:[a,b]},
     trocas:[{tipo:'Compressor',antes:'Antigo',depois:'Novo',quando:'2026-02-01',quem:'Antigo'}]}};
   __LOJA.ordens={
    o1:{numero:'OS-CERTA',clienteId:'c1',chopeiraId:'h1',status:'aberto',historico:[]},
    o2:{numero:'OS-ERRADA',clienteId:'c2',chopeiraId:'h1',status:'aberto',historico:[]}
   };__salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  const original=await pg.evaluate(()=>JSON.stringify(__LOJA.chopeiras.h1.fichaOriginal));
  await pg.evaluate(()=>{irPara('chopeiras');editarComponentes('h1');});
  assert((await pg.locator('#comp_ordem').innerText()).includes('OS-CERTA'));
  assert(!(await pg.locator('#comp_ordem').innerText()).includes('OS-ERRADA'));
  await pg.evaluate(()=>{editando.itens.reverse();desenharComponentes();});
  await pg.locator('#btComp').click();
  await pg.waitForFunction(()=>__LOJA.chopeiras.h1.componentes[0].serie==='002');
  await pg.waitForSelector('button:has-text("Editar ficha")');
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.trocas.length),1);
  assert((await pg.locator('#tela').innerText()).includes('registro igual'));
  assert(!(await pg.locator('#tela').innerText()).includes('trocado'));
  // Uma observação do componente identificado, sem alegar substituição física.
  await pg.evaluate(()=>editarComponentes('h1'));
  await pg.selectOption('#comp_ordem','o1');
  await pg.evaluate(()=>{editando.itens[1].obs='Nota fictícia';window.__modoLote='rejeitar';});
  await pg.locator('#btComp').click();
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('falha sintética'));
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.trocas.length),1);
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.componentes[1].obs),'');
  await pg.locator('#btComp').click();await pg.waitForFunction(()=>__LOJA.chopeiras.h1.trocas.length===2);
  await pg.waitForSelector('button:has-text("Editar ficha")');
  const ficha=await pg.evaluate(()=>__LOJA.chopeiras.h1);
  assert.equal(JSON.stringify(ficha.fichaOriginal),original);
  assert.equal(ficha.componentes[1].extra,'preservar');
  assert.equal(ficha.trocas[1].natureza,'Dados do registro revistos');
  assert.equal(ficha.trocas[1].ordemId,'o1');
  // Vínculo de OS mudou depois de abrir a ficha, transação não grava.
  await pg.evaluate(()=>editarComponentes('h1'));await pg.selectOption('#comp_ordem','o1');
  await pg.evaluate(()=>{editando.itens[1].modelo='Tentativa';__LOJA.ordens.o1.clienteId='c2';__salvarLoja();});
  await pg.locator('#btComp').click();
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('mudou de vínculo'));
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.componentes[1].modelo),'Fictício A');
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.trocas.length),2);
  // Duas peças substituídas na lista sem série correspondente: registros
  // acrescentados e retirados, não inventar uma troca física de A por B.
  await pg.evaluate(()=>{editarComponentes('h1');editando.itens[0].serie='003';editando.itens[1].serie='004';});
  await pg.locator('#btComp').click();await pg.waitForFunction(()=>__LOJA.chopeiras.h1.trocas.length===6);
  const novas=await pg.evaluate(()=>__LOJA.chopeiras.h1.trocas.slice(2).map(x=>x.natureza));
  assert.deepEqual(novas,['Registro acrescentado','Registro acrescentado','Registro retirado da ficha','Registro retirado da ficha']);
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.chopeiras.h1.fichaOriginal)),original);
  // Se a resposta se perde após confirmação do histórico, recibo impede repetir.
  await pg.waitForSelector('button:has-text("Editar ficha")');
  await pg.evaluate(()=>{editarComponentes('h1');editando.itens[0].obs='Revisão final fictícia';window.__modoLote='resposta-perdida';});
  await pg.locator('#btComp').click();await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('resposta sintética perdida'));
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.trocas.length),7);
  assert(await pg.evaluate(()=>!!lerEnvioFicha()));
  await pg.locator('#btComp').click();assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.trocas.length),7);
  await pg.reload();await pg.waitForSelector('#nav button');await pg.evaluate(()=>irPara('chopeiras'));
  await pg.locator('button:has-text("Conferir edição anterior")').click();
  await pg.waitForFunction(()=>lerEnvioFicha()===null);
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.trocas.length),7);
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.chopeiras.h1.fichaOriginal)),original);
  console.log('Componentes: múltiplos do mesmo tipo, reordenação, revisão por série, preservação, falha e OS por empresa aprovados.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});

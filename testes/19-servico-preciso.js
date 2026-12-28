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
    const x={tipo:'Capacitor legado',marca:'Fictícia',modelo:'Igual',serie:'',spec:'',obs:'',extra:'preservar na linha 1'};
    const y={...x,extra:'preservar no histórico da linha 2'};
    __LOJA.clientes={c1:{nomeFantasia:'Empresa A'},c2:{nomeFantasia:'Empresa B'}};
    __LOJA.chopeiras={h1:{clienteId:'c1',codigo:'TESTE',componentes:[x,y,{tipo:'Compressor',modelo:'Não mexer'}],
      fichaOriginal:{quando:'2026-01-01',itens:[x,y]},trocas:[{tipo:'Outro',antes:'A',depois:'B'}]}};
    __LOJA.ordens={
      o1:{numero:'OS-CERTA',clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'TESTE',status:'aberto',historico:[],agenda:{},servicos:[]},
      o2:{numero:'OS-ERRADA',clienteId:'c2',chopeiraId:'h1',chopeiraCodigo:'TESTE',status:'aberto',historico:[],agenda:{},servicos:[]}
    };__salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  const original=await pg.evaluate(()=>JSON.stringify(__LOJA.chopeiras.h1.fichaOriginal));
  async function abrir(id='o1'){
    await pg.evaluate(async id=>{irPara('chamados');await abrirOrdem(id);montarServico();mudarTipoServico('Troca de peça');mudarCompServico('tipo','Capacitor legado');verOrdem();},id);
  }
  await abrir();
  assert((await pg.locator('#alvoServico').innerText()).includes('Linha 1'));
  assert((await pg.locator('#alvoServico').innerText()).includes('Linha 2'));
  await pg.evaluate(()=>mudarCompServico('modelo','Novo fictício'));
  await pg.locator('#btServico').click();
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.servicos.length),0);
  await pg.selectOption('#alvoServico','1');
  await pg.locator('#btServico').click(); // confirmação ainda ausente
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.servicos.length),0);
  await pg.locator('#confTrocaServico').check();
  await pg.evaluate(()=>{window.__modoLote='rejeitar';});
  await pg.locator('#btServico').click();
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('falha sintética'));
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.servicos.length),0);
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.componentes[1].modelo),'Igual');
  await pg.locator('#btServico').click();
  await pg.waitForFunction(()=>__LOJA.ordens.o1.servicos.length===1);
  await pg.waitForSelector('button:has-text("+ Registrar serviço")');
  const ficha=await pg.evaluate(()=>__LOJA.chopeiras.h1);
  assert.equal(ficha.componentes.length,3);
  assert.equal(ficha.componentes[0].extra,'preservar na linha 1');
  assert.equal(ficha.componentes[1].modelo,'Novo fictício');
  assert.equal(ficha.componentes[2].modelo,'Não mexer');
  assert.equal(ficha.trocas.length,2);
  assert.equal(ficha.trocas[1].componenteAntes.extra,'preservar no histórico da linha 2');
  assert.equal(JSON.stringify(ficha.fichaOriginal),original);
  // Registros com dados iguais: confirmação explícita, sem apagar irmão.
  await abrir();await pg.selectOption('#alvoServico','0');
  await pg.evaluate(()=>{mudarCompServico('marca','Fictícia');mudarCompServico('modelo','Igual');});
  await pg.locator('#confTrocaServico').check();
  await pg.evaluate(()=>{window.__modoLote='resposta-perdida';});
  await pg.locator('#btServico').click();
  await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('resposta sintética perdida'));
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.servicos.length),2);
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.componentes.length),3);
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.servicos[1].substituicao.mesmosDados),true);
  await pg.locator('#btServico').click();assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.servicos.length),2);
  await pg.reload();await pg.waitForSelector('#nav button');await pg.evaluate(()=>irPara('chamados'));
  await pg.locator('button:has-text("Conferir edição anterior")').click();
  await pg.waitForFunction(()=>lerEnvioFicha()===null);
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o1.servicos.length),2);
  // Anterior não identificada: acrescentar sem retirar nenhum registro.
  await abrir();await pg.selectOption('#alvoServico','novo');await pg.evaluate(()=>mudarCompServico('modelo','Terceiro fictício'));
  await pg.locator('#confTrocaServico').check();await pg.locator('#btServico').click();
  await pg.waitForFunction(()=>__LOJA.ordens.o1.servicos.length===3);
  await pg.waitForSelector('button:has-text("+ Registrar serviço")');
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.componentes.length),4);
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.componentes[1].modelo),'Novo fictício');
  // Vínculo incorreto de empresa não expõe opções nem grava troca.
  await abrir('o2');assert.equal(await pg.locator('#alvoServico').count(),0);
  await pg.evaluate(()=>mudarCompServico('modelo','Tentativa'));
  await pg.locator('#confTrocaServico').check();await pg.locator('#btServico').click();
  assert.equal(await pg.evaluate(()=>__LOJA.ordens.o2.servicos.length),0);
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.componentes.length),4);
  // Outro serviço sem troca, confirmação independente e ficha intacta.
  await pg.evaluate(()=>{mudarTipoServico('Limpeza');mudarServico('detalhe','Limpeza fictícia');});
  await pg.locator('#btServico').click();await pg.waitForFunction(()=>__LOJA.ordens.o2.servicos.length===1);
  assert.equal(await pg.evaluate(()=>__LOJA.chopeiras.h1.componentes.length),4);
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.chopeiras.h1.fichaOriginal)),original);
  console.log('Serviço: escolha explícita, confirmação, iguais, legado, transação, perda de resposta, vínculo e outros serviços aprovados.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});

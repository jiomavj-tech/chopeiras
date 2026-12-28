const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)|wa\.me/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
    const c={nomeFantasia:'CLIENTE-FICTICIO'},h={codigo:'FIC-01',clienteId:'c1'};
    const o={numero:'OS-FIC',clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'FIC-01',status:'concluido',historico:[],servicos:[],fotos:[]};
    const l={numero:'LAUDO-FIC',revisao:1,emitidoEm:'2026-12-01T12:00:00Z',tecnico:'Fictício',problemaConstatado:'Constatação fictícia',componentes:[],pecas:[],contexto:contextoLaudo(o,c,h,[])};
    __LOJA.clientes={c1:c};__LOJA.chopeiras={h1:h};__LOJA.ordens={o1:{...o,laudo:l,laudosAnteriores:[l]}};__salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
    window.__downloads=[];window.__shares=[];window.__modoShare='ok';window.__suporta=true;window.__ativacao=true;
    Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>__suporta});
    Object.defineProperty(navigator,'userActivation',{configurable:true,get:()=>({isActive:__ativacao})});
    Object.defineProperty(navigator,'share',{configurable:true,value:async d=>{
      __shares.push({nome:d.files[0].name,tipo:d.files[0].type,tamanho:d.files[0].size,titulo:d.title});
      if(__modoShare==='cancelar')throw new DOMException('cancelado','AbortError');
      if(__modoShare==='falhar')throw new DOMException('erro fictício','NotAllowedError');
      if(__modoShare==='aguardar')await new Promise((_,reject)=>window.__liberarShare=()=>reject(new DOMException('erro tardio','NotAllowedError')));
    }});
    HTMLAnchorElement.prototype.click=function(){__downloads.push(this.download);};
  });
  const contagem=()=>pg.evaluate(()=>[__downloads.length,__shares.length]);
  await pg.evaluate(async()=>{irPara('chamados');await abrirOrdem('o1');});
  await pg.click('#btPdf');await pg.waitForFunction(()=>__downloads.length===1);assert.deepEqual(await contagem(),[1,0]);
  await pg.evaluate(()=>__modoShare='cancelar');await pg.click('#btShare');await pg.waitForFunction(()=>__shares.length===1);assert.deepEqual(await contagem(),[1,1]);
  await pg.locator('details').filter({has:pg.locator('#btPdfRev0')}).locator('summary').click();
  await pg.click('#btPdfRev0');await pg.waitForFunction(()=>__downloads.length===2);assert.deepEqual(await contagem(),[2,1]);
  await pg.evaluate(()=>__modoShare='falhar');await pg.click('#btShareRev0');await pg.waitForFunction(()=>__shares.length===2);
  assert.deepEqual(await contagem(),[2,2]);assert((await pg.locator('#toast').innerText()).includes('Nenhum download'));
  await pg.evaluate(()=>{irPara('chopeiras');verChopeiraId('h1');__modoShare='ok';});
  await pg.click('button:has-text("Relatório de manutenção (baixar)")');assert.deepEqual(await contagem(),[3,2]);
  await pg.click('button:has-text("Compartilhar relatório")');assert.deepEqual(await contagem(),[3,3]);
  await pg.evaluate(()=>{irPara('avulsos');novoOrcAvulso();editando.dados.nome='FICTICIO';editando.dados.itens=[{descricao:'ITEM',qtd:'1',valorUnit:'12,34'}];formOrcAvulso();});
  await pg.click('button:has-text("Gerar PDF (baixar)")');assert.deepEqual(await contagem(),[4,3]);
  await pg.evaluate(()=>__suporta=false);
  await pg.click('button:has-text("Compartilhar PDF")');assert.deepEqual(await contagem(),[4,3]);
  assert((await pg.locator('#toast').innerText()).includes('não disponível'));
  await pg.evaluate(()=>{__suporta=true;__ativacao=false;});
  await pg.click('button:has-text("Compartilhar PDF")');
  await pg.waitForSelector('#pdfCompartilharPronto');assert.deepEqual(await contagem(),[4,3]);
  await pg.locator('#pdfCompartilharPronto button:has-text("Cancelar")').click();assert.deepEqual(await contagem(),[4,3]);
  await pg.click('button:has-text("Compartilhar PDF")');
  await pg.evaluate(()=>editando.dados.observacoes='mudança após preparar');
  await pg.click('button:has-text("Compartilhar PDF preparado")');assert.deepEqual(await contagem(),[4,3]);
  await pg.click('button:has-text("Compartilhar PDF")');await pg.click('button:has-text("Compartilhar PDF preparado")');
  assert.deepEqual(await contagem(),[4,4]);
  await pg.evaluate(()=>{novaVisita();editando.dados.nome='FICTICIO';editando.dados.itens=[{equipamento:'EQUIP-FIC',detalhe:'VISITA-FIC'}];formVisita();__ativacao=true;});
  await pg.click('button:has-text("Gerar PDF (baixar)")');assert.deepEqual(await contagem(),[5,4]);
  await pg.evaluate(()=>__modoShare='aguardar');await pg.click('button:has-text("Compartilhar PDF")');
  await pg.waitForFunction(()=>typeof __liberarShare==='function');
  await pg.evaluate(()=>{EU={...EU,uid:'outra-conta-ficticia'};editando=null;__liberarShare();});
  assert.deepEqual(await contagem(),[5,5]);
  assert(await pg.evaluate(()=>__shares.every(s=>s.tipo==='application/pdf'&&s.tamanho>100)));
  console.log('PDF: download local, share explícito, histórico, relatório, avulsos, cancelamento/erro, ativação expirada e conta/rascunho alterados; todos simulados.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});

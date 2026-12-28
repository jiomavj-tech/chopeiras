const assert=require('node:assert/strict');
const fs=require('fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
   __LOJA.clientes={c1:{nomeFantasia:'Empresa fictícia'},c2:{nomeFantasia:'Outra Empresa'}};
   __LOJA.chopeiras={h1:{codigo:'FIC-01',clienteId:'c1'},h2:{codigo:'FIC-02',clienteId:'c2'}};
   const ord={clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'FIC-01',status:'entregue',historico:[]};
   __LOJA.ordens={legado:{...ord,refImportacao:'LEGADO'},dup1:{...ord,refImportacao:'DUP'},dup2:{...ord,refImportacao:'dup'}};
   __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{irPara('chopeiras');importarEquipamentos();});
  await pg.selectOption('#imp_cliente','c1');
  const origem={ref:'Café-001',chopeiraCodigo:'FIC-01',status:'entregue',quando:'2026-12-01',problemaRelatado:'Teste fictício',servicos:[{tipo:'Limpeza',detalhe:'Registro original'}]};
  async function previa(c,pretty=false){
    await pg.fill('#imp_texto',JSON.stringify({chamados:Array.isArray(c)?c:[c]},null,pretty?2:0));await pg.click('button:has-text("Conferir")');
    await pg.waitForFunction(()=>!!editando.dados.lido&&!editando.dados.validando);
  }
  for(const [ref,aviso] of [['LEGADO','legada sem comprovante'],['DUP','mais de um registro']]){
    await previa({...origem,ref});assert((await pg.textContent('#imp_resultado')).includes(aviso));assert.equal(await pg.locator('#btImportarEq').count(),0);
  }
  await previa(origem);await pg.click('#btImportarEq');
  await pg.waitForFunction(()=>Object.values(__LOJA.ordens).some(o=>o.refImportacao==='Café-001')&&document.querySelector('#toast').textContent.includes('confirmados'));
  const criado=await pg.evaluate(()=>Object.entries(__LOJA.ordens).find(([_,o])=>o.refImportacao==='Café-001'));
  assert(criado[0].startsWith('importacao-os-'));assert.equal(criado[1].refImportacaoProva.length,64);
  const base=await pg.evaluate(()=>JSON.stringify(__LOJA.ordens));
  await pg.evaluate(()=>importarEquipamentos());await pg.selectOption('#imp_cliente','c1');
  await previa({...origem,ref:'CAFE\u0301-001'},true);
  assert((await pg.textContent('#imp_resultado')).includes('Não há nada a fazer'));assert.equal(await pg.locator('#btImportarEq').count(),0);
  await previa({...origem,ref:'Cafe-001'});assert((await pg.textContent('#imp_resultado')).includes('semelhante'));
  await previa({...origem,problemaRelatado:'Outro registro'});assert((await pg.textContent('#imp_resultado')).includes('conteúdo divergente'));
  await pg.selectOption('#imp_cliente','c2');await previa({...origem,chopeiraCodigo:'FIC-02'});assert((await pg.textContent('#imp_resultado')).includes('outro vínculo'));
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.ordens)),base);
  await pg.selectOption('#imp_cliente','c1');await previa({...origem,ref:'CONCORRENTE'});
  await pg.evaluate(async()=>{
    const id='importacao-os-'+await hashImportacao(chaveRefImportacao('CONCORRENTE'));
    __antesTransacao=()=>{__LOJA.ordens[id]={refImportacao:'CONCORRENTE',clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'FIC-01',status:'entregue',refImportacaoProva:'outra-sessao',historico:[{nota:'Preservar'}]};__salvarLoja();};
  });
  await pg.click('#btImportarEq');await pg.waitForFunction(()=>document.querySelector('#toast').textContent.includes('ocupada durante'));
  const concorrente=await pg.evaluate(()=>Object.values(__LOJA.ordens).filter(o=>o.refImportacao==='CONCORRENTE'));
  assert.equal(concorrente.length,1);assert.equal(concorrente[0].refImportacaoProva,'outra-sessao');assert.equal(concorrente[0].historico[0].nota,'Preservar');
  assert(await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('Referência OS: NFC/caixa, acento divergente, conteúdo distinto, vínculo, legado, ambiguidade e concorrência preservados.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});

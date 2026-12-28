const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
  const pg=await b.newPage({viewport:{width:390,height:844}});
  await pg.addInitScript(fs.readFileSync(__dirname+'/firestore-de-mentira.js','utf8'));
  await pg.addInitScript(()=>Object.defineProperty(navigator,'canShare',{value:()=>false}));
  await pg.route(/gstatic\.com|googleapis\.com|accounts\.google\.com|\/sw\.js(\?|$)/,r=>r.abort());
  await pg.goto(process.env.URL_TESTE);await pg.waitForSelector('#nav button');
  await pg.evaluate(()=>{
    const c={nomeFantasia:'Cliente fictício'},h={codigo:'FIC-01',clienteId:'c1'},o={numero:'OS-01',clienteId:'c1',chopeiraId:'h1',chopeiraCodigo:'FIC-01',status:'concluido',historico:[],fotos:[],servicos:[]};
    const l={numero:'LAUDO-TESTE',revisao:1,emitidoEm:'2026-12-01T12:00:00Z',tecnico:'Técnico fictício',problemaConstatado:'CONTEUDO-FICTICIO-PROTEGIDO',componentes:[],servicoExecutado:'Registro fictício',recomendacoes:'',pecas:[]};
    const antigo={...l,contexto:contextoLaudo(o,c,h,[])};
    const novo={...l,criterioPecas:2,versaoVinculo:1,contexto:contextoLaudo(o,c,h,[],true,'o1')};
    const mudou=(numero,laudo)=>({...o,numero,laudo});
    __LOJA.clientes={c1:c};__LOJA.chopeiras={h1:h};
    __LOJA.ordens={o1:{...o,laudo:novo,laudosAnteriores:[l,{...novo,contexto:null},{...antigo,contexto:{...antigo.contexto,numero:'OS-OUTRA'}},antigo]},
      o2:mudou('OS-02',novo),o3:mudou('OS-01',novo),o4:mudou('OS-04',l),o5:mudou('OS-05',{...novo,contexto:null}),
      o6:mudou('OS-06',{...novo,contexto:{...novo.contexto,numero:'OS-06',ordemId:null}}),
      o7:mudou('OS-07',{...antigo,contexto:contextoLaudo({...o,numero:'OS-07'},c,h,[])}),
      o8:mudou('OS-08',{...novo,contexto:{...novo.contexto,numero:'OS-08',ordemId:'o8',clienteId:'outro'}})};
    __salvarLoja();
  });
  await pg.reload();await pg.waitForSelector('#nav button');
  const antes=await pg.evaluate(()=>JSON.stringify(__LOJA.ordens));
  await pg.evaluate(()=>{window.__pdfGerados=0;const original=escreverPDF;escreverPDF=(...a)=>{__pdfGerados++;return original(...a);};HTMLAnchorElement.prototype.click=function(){};});
  async function abrir(id){await pg.evaluate(async id=>{irPara('chamados');await abrirOrdem(id);},id);}
  await abrir('o1');assert.equal(await pg.locator('#btPdf').count(),1);
  for(let i=0;i<4;i++)assert.equal(await pg.locator('#btPdfRev'+i).count(),0,'histórico ambíguo ou inválido '+i);
  await pg.evaluate(async()=>{await baixarLaudo();for(let i=0;i<4;i++)await baixarLaudo(i);});
  assert.equal(await pg.evaluate(()=>__pdfGerados),1);
  for(const [id,estado] of [['o2','divergente'],['o3','divergente'],['o4','legado'],['o5','incompleto'],['o6','incompleto'],['o8','divergente']]){
    await abrir(id);
    assert.equal(await pg.evaluate(()=>estadoVinculoLaudo(editando.dados.laudo,editando.dados)),estado);
    assert.equal(await pg.locator('#btPdf').count(),0);
    assert.equal(await pg.locator('button:has-text("Refazer como revisão")').count(),0);
    assert(!(await pg.locator('#tela').innerText()).includes('CONTEUDO-FICTICIO-PROTEGIDO'));
    await pg.evaluate(async()=>{await baixarLaudo();montarLaudoForm();});
    assert.equal(await pg.evaluate(()=>__pdfGerados),1);
    assert.notEqual(await pg.evaluate(()=>editando.modo),'laudo');
  }
  await abrir('o7');assert.equal(await pg.locator('#btPdf').count(),1);
  await pg.evaluate(()=>baixarLaudo());assert.equal(await pg.evaluate(()=>__pdfGerados),2);
  assert.equal(await pg.evaluate(()=>JSON.stringify(__LOJA.ordens)),antes);
  console.log('Vínculo de laudos: ID/OS, mesmo equipamento/empresa, colisão legado, contexto incompleto, PDF histórico preservado; sem mutação.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
